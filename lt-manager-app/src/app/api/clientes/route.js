import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { esAdminDeNegocio } from '@/lib/permisos';
import { estadoMembresia } from '@/lib/membresia';

// GET /api/clientes — listar los del negocio activo.
// Acepta ?q= (búsqueda server-side), ?skip= y ?take= (paginación).
// Sin parámetros devuelve todos, para no romper a los consumidores actuales.
export async function GET(request) {
  const ctxGuard = await exigirModulo('clientes');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const url = new URL(request.url);
    const q = String(url.searchParams.get('q') || '').trim();
    const skip = Math.max(0, Number(url.searchParams.get('skip')) || 0);
    const takeParam = Number(url.searchParams.get('take'));
    const take = Number.isFinite(takeParam) && takeParam > 0 ? Math.min(500, takeParam) : undefined;

    const where = {
      negocioId: negocio.id,
      ...(q
        ? {
            OR: [
              { nombre: { contains: q, mode: 'insensitive' } },
              { telefono: { contains: q } },
              { dni: { contains: q } },
              { email: { contains: q, mode: 'insensitive' } },
              { etiquetas: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const esGim = negocio.rubro === 'GIMNASIO';
    const clientes = await prisma.cliente.findMany({
      where,
      orderBy: { creadoEn: 'desc' },
      ...(Number.isFinite(take) ? { take } : {}),
      ...(skip ? { skip } : {}),
      include: {
        _count: { select: { turnos: true } },
        ...(esGim
          ? {
              turnos: {
                orderBy: { fecha: 'desc' },
                select: { pago: { select: { fecha: true, monto: true } }, servicio: { select: { nombre: true, duracion: true, id: true } } },
              },
            }
          : {
              // La última vez que vino, para la lista.
              turnos: {
                where: { fecha: { lte: new Date() }, estado: { notIn: ['CANCELADO', 'NO_SHOW'] } },
                orderBy: { fecha: 'desc' },
                take: 1,
                select: { fecha: true },
              },
            }),
      },
    });

    // Cuánto debe cada uno: solo lo ve quien administra la plata.
    const deudas = esAdminDeNegocio(ctxGuard.usuario, negocio, ctxGuard.miembro)
      ? await prisma.deuda.groupBy({
          by: ['clienteId'],
          where: { negocioId: negocio.id, estado: 'ABIERTA' },
          _sum: { saldo: true },
        })
      : [];
    const deudaDe = new Map(deudas.map((d) => [d.clienteId, d._sum.saldo || 0]));

    const resultado = esGim
      ? clientes.map((c) => {
          const { turnos, ...resto } = c;
          return { ...resto, deuda: deudaDe.get(c.id) || 0, membresia: estadoMembresia(turnos) };
        })
      : clientes.map(({ turnos, ...resto }) => ({
          ...resto,
          deuda: deudaDe.get(resto.id) || 0,
          ultimaVisita: turnos[0]?.fecha || null,
        }));

    return NextResponse.json(resultado);
  } catch (error) {
    console.error('[clientes]', error);
    return NextResponse.json({ error: 'Error al obtener clientes' }, { status: 500 });
  }
}

// POST /api/clientes — crear nuevo cliente
export async function POST(request) {
  const ctxGuard = await exigirModulo('clientes');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const body = await request.json();
    const { nombre, dni, telefono, email, notas, etiquetas, topeCredito } = body;

    if (!nombre?.trim()) {
      return NextResponse.json({ error: 'El nombre es requerido' }, { status: 400 });
    }

    let tope = null;
    if (topeCredito !== undefined && topeCredito !== null && topeCredito !== '') {
      const topeNum = Number(topeCredito);
      if (!Number.isFinite(topeNum) || topeNum < 0) {
        return NextResponse.json({ error: 'El tope de crédito debe ser un número positivo' }, { status: 400 });
      }
      tope = Math.round(topeNum * 100) / 100;
    }

    const cliente = await prisma.cliente.create({
      data: {
        nombre: nombre.trim(),
        dni: dni?.trim() || null,
        telefono: telefono?.trim() || null,
        email: email?.trim() || null,
        notas: notas?.trim() || null,
        etiquetas: etiquetas?.trim() || null,
        topeCredito: tope,
        negocioId: negocio.id,
        // En gimnasio, todo cliente nuevo entra como socio activo.
        ...(negocio.rubro === 'GIMNASIO'
          ? { estadoSocio: 'ACTIVO', fechaIngreso: new Date() }
          : {}),
      },
    });
    return NextResponse.json(cliente, { status: 201 });
  } catch (error) {
    console.error('[clientes]', error);
    return NextResponse.json({ error: 'Error al crear cliente' }, { status: 500 });
  }
}
