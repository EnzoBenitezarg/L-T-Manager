import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';
import { parseConfig } from '@/lib/negocioConfig';
import { abonar, repartirAbono } from '@/lib/abonos';
import { moraDeDeuda, topeDisponibleDe, formatearTope } from '@/lib/fiados';

// GET /api/deudas — listar deudas del negocio activo
export async function GET() {
  const ctx = await exigirModulo('cobros');
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const deudas = await prisma.deuda.findMany({
      where: { negocioId: negocio.id },
      orderBy: { creadoEn: 'desc' },
      include: {
        cliente: true,
        turno: { include: { servicio: true } },
        abonos: { orderBy: { fecha: 'desc' } },
      },
    });
    const fiados = parseConfig(negocio.config).fiados;
    const conMora = deudas.map((d) => ({ ...d, ...moraDeDeuda(d, fiados) }));
    const abiertas = conMora.filter((d) => d.estado === 'ABIERTA');
    const totalPendiente =
      Math.round(abiertas.reduce((s, d) => s + Number(d.saldo || 0), 0) * 100) / 100;
    const totalMora = Math.round(abiertas.reduce((s, d) => s + d.moraImporte, 0) * 100) / 100;
    return NextResponse.json({ deudas: conMora, totalPendiente, totalMora });
  } catch (error) {
    console.error('[deudas]', error);
    return NextResponse.json({ error: 'Error al obtener deudas' }, { status: 500 });
  }
}

// POST /api/deudas — crear deuda suelta
export async function POST(request) {
  const ctx = await exigirModulo('cobros');
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const body = await request.json();
    const { clienteId, concepto, total } = body;

    const clienteIdNum = Number(clienteId);
    const totalNum = Number(total);
    if (!Number.isInteger(clienteIdNum) || clienteIdNum <= 0) {
      return NextResponse.json({ error: 'Cliente inválido' }, { status: 400 });
    }
    if (!concepto?.trim()) {
      return NextResponse.json({ error: 'El concepto es requerido' }, { status: 400 });
    }
    if (!Number.isFinite(totalNum) || totalNum <= 0) {
      return NextResponse.json({ error: 'El total debe ser mayor a 0' }, { status: 400 });
    }

    const cliente = await prisma.cliente.findFirst({
      where: { id: clienteIdNum, negocioId: negocio.id },
    });
    if (!cliente) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });

    const fiados = parseConfig(negocio.config).fiados;
    const tope = await topeDisponibleDe(prisma, cliente, negocio.id, fiados);
    const errorTope = formatearTope(tope, totalNum);
    if (errorTope) return NextResponse.json({ error: errorTope }, { status: 400 });

    const deuda = await prisma.deuda.create({
      data: {
        clienteId: clienteIdNum,
        concepto: concepto.trim(),
        total: totalNum,
        saldo: totalNum,
        estado: 'ABIERTA',
        negocioId: negocio.id,
      },
      include: { cliente: true },
    });
    return NextResponse.json(deuda, { status: 201 });
  } catch (error) {
    console.error('[deudas]', error);
    return NextResponse.json({ error: 'Error al crear deuda' }, { status: 500 });
  }
}

// PATCH /api/deudas — un cliente paga lo que debe, sin elegir cuál deuda: se
// descuenta primero la más vieja. body: { clienteId, monto, metodo }
export async function PATCH(request) {
  const ctx = await exigirModulo('cobros');
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const { clienteId, monto, metodo } = await request.json();
    const montoNum = Number(monto);
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      return NextResponse.json({ error: 'El monto debe ser mayor a 0' }, { status: 400 });
    }

    const pendiente = await prisma.$transaction(
      async (tx) => {
        const deudas = await tx.deuda.findMany({
          where: { negocioId: negocio.id, clienteId: Number(clienteId), estado: 'ABIERTA' },
          orderBy: { creadoEn: 'asc' },
        });
        const total = Math.round(deudas.reduce((s, d) => s + Number(d.saldo || 0), 0) * 100) / 100;
        if (montoNum > total) throw new Error('PAGA_DE_MAS');
        for (const parte of repartirAbono(deudas, montoNum)) {
          await abonar(tx, { ...parte, metodo });
        }
        return Math.round((total - montoNum) * 100) / 100;
      },
      { timeout: 15000 }
    );
    return NextResponse.json({ ok: true, pendiente });
  } catch (error) {
    if (error?.message === 'PAGA_DE_MAS') {
      return NextResponse.json({ error: 'El pago es mayor que lo que debe' }, { status: 400 });
    }
    if (error?.message === 'DEUDA_CAMBIO') {
      return NextResponse.json({ error: 'La deuda cambió recién. Vuelve a intentar.' }, { status: 409 });
    }
    console.error('[deudas]', error);
    return NextResponse.json({ error: 'Error al registrar el pago' }, { status: 500 });
  }
}
