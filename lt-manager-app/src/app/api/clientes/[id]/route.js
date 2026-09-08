import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo } from '@/lib/auth';
import { estadoMembresia } from '@/lib/membresia';
import { serializarFicha } from '@/lib/ficha';

// GET /api/clientes/[id] — detalle con historial
export async function GET(request, { params }) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const { id } = await params;
    const cliente = await prisma.cliente.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
      include: {
        turnos: {
          orderBy: { fecha: 'desc' },
          include: { servicio: true, pago: true },
        },
        deudas: { orderBy: { creadoEn: 'desc' }, include: { abonos: true } },
        presupuestos: { orderBy: { creadoEn: 'desc' } },
        giftCards: { orderBy: { creadoEn: 'desc' } },
      },
    });
    if (!cliente) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });

    const totalGastado = cliente.turnos.reduce((acc, t) => {
      if (t.pago) acc += Number(t.pago.monto);
      return acc;
    }, 0);
    const turnosCompletados = cliente.turnos.filter((t) => t.estado === 'COMPLETADO').length;

    const membresia = negocio.rubro === 'GIMNASIO' ? estadoMembresia(cliente.turnos) : null;

    const actividad = [];
    for (const t of cliente.turnos) {
      actividad.push({
        tipo: 'TURNO',
        fecha: t.fecha,
        titulo: t.servicio?.nombre || 'Turno',
        detalle: `${t.estado} · ${t.pago ? '$' + t.pago.monto : 'sin cobrar'}`,
      });
    }
    for (const d of cliente.deudas || []) {
      actividad.push({
        tipo: 'DEUDA',
        fecha: d.creadoEn,
        titulo: `Deuda de ${d.concepto}`,
        detalle: `saldo $${d.saldo} (${d.estado})`,
      });
      for (const a of d.abonos || []) {
        actividad.push({
          tipo: 'ABONO',
          fecha: a.fecha,
          titulo: 'Abono a deuda',
          detalle: `$${a.monto} (${a.metodo})`,
        });
      }
    }
    for (const p of cliente.presupuestos || []) {
      actividad.push({
        tipo: 'PRESUPUESTO',
        fecha: p.creadoEn,
        titulo: `Presupuesto Nº ${p.numero}`,
        detalle: p.estado,
      });
    }
    for (const g of cliente.giftCards || []) {
      actividad.push({
        tipo: 'GIFTCARD',
        fecha: g.creadoEn,
        titulo: `Gift card ${g.codigo}`,
        detalle: `saldo $${g.saldo}`,
      });
    }
    actividad.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

    return NextResponse.json({
      ...cliente,
      totalGastado: Math.round(totalGastado * 100) / 100,
      turnosCompletados,
      membresia,
      actividad: actividad.slice(0, 50),
    });
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener cliente' }, { status: 500 });
  }
}

// PUT /api/clientes/[id] — actualizar cliente
export async function PUT(request, { params }) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const { id } = await params;
    const body = await request.json();
    const { nombre, dni, telefono, email, etiquetas, puntos, ficha, fechaNacimiento } = body;

    const data = {};
    if (nombre !== undefined) {
      if (!nombre?.trim()) {
        return NextResponse.json({ error: 'El nombre es requerido' }, { status: 400 });
      }
      data.nombre = nombre.trim();
    }
    if (dni !== undefined) data.dni = dni?.trim() || null;
    if (telefono !== undefined) data.telefono = telefono?.trim() || null;
    if (email !== undefined) data.email = email?.trim() || null;
    if (etiquetas !== undefined) data.etiquetas = etiquetas?.trim() || null;
    if (fechaNacimiento !== undefined) data.fechaNacimiento = fechaNacimiento ? new Date(fechaNacimiento) : null;
    if (puntos !== undefined && puntos !== null && puntos !== '') {
      data.puntos = Math.max(0, Math.floor(Number(puntos)));
    }
    if (ficha) {
      data.notas = serializarFicha(ficha);
    }

    const cliente = await prisma.cliente.updateMany({
      where: { id: Number(id), negocioId: negocio.id },
      data,
    });
    if (cliente.count === 0) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: 'Error al actualizar cliente' }, { status: 500 });
  }
}

// DELETE /api/clientes/[id] — eliminar cliente
export async function DELETE(request, { params }) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const { id } = await params;
    await prisma.cliente.deleteMany({ where: { id: Number(id), negocioId: negocio.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: 'Error al eliminar cliente' }, { status: 500 });
  }
}