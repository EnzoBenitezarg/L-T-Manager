import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo } from '@/lib/auth';

async function deudaConDetalle(negocioId, id) {
  return prisma.deuda.findFirst({
    where: { id, negocioId },
    include: {
      cliente: true,
      turno: { include: { servicio: true } },
      abonos: { orderBy: { fecha: 'desc' } },
    },
  });
}

// POST /api/deudas/[id] — registrar abono
export async function POST(request, { params }) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const { id } = await params;
    const deuda = await deudaConDetalle(negocio.id, Number(id));
    if (!deuda) return NextResponse.json({ error: 'Deuda no encontrada' }, { status: 404 });
    if (deuda.estado !== 'ABIERTA') {
      return NextResponse.json({ error: 'La deuda no está abierta' }, { status: 400 });
    }

    const body = await request.json();
    const { monto, metodo } = body;
    const montoNum = Number(monto);
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      return NextResponse.json({ error: 'El monto debe ser mayor a 0' }, { status: 400 });
    }

    const nuevoSaldo = Math.max(0, Number(deuda.saldo || 0) - montoNum);
    const pagada = nuevoSaldo <= 0;

    const [, actualizada] = await prisma.$transaction([
      prisma.deudaAbono.create({
        data: {
          deudaId: deuda.id,
          negocioId: negocio.id,
          monto: montoNum,
          metodo: metodo || 'EFECTIVO',
        },
      }),
      prisma.deuda.update({
        where: { id: deuda.id },
        data: { saldo: pagada ? 0 : nuevoSaldo, estado: pagada ? 'PAGADA' : 'ABIERTA' },
        include: {
          cliente: true,
          turno: { include: { servicio: true } },
          abonos: { orderBy: { fecha: 'desc' } },
        },
      }),
    ]);

    return NextResponse.json(actualizada);
  } catch (error) {
    return NextResponse.json({ error: 'Error al registrar abono' }, { status: 500 });
  }
}

// PATCH /api/deudas/[id] — pagar todo / cancelar deuda
// body: { accion: 'PAGAR' | 'CANCELAR' }
export async function PATCH(request, { params }) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const { id } = await params;
    const body = await request.json();
    const { accion } = body;

    const deuda = await prisma.deuda.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
      select: { id: true },
    });
    if (!deuda) return NextResponse.json({ error: 'Deuda no encontrada' }, { status: 404 });

    if (accion === 'PAGAR') {
      await prisma.deuda.update({ where: { id: deuda.id }, data: { saldo: 0, estado: 'PAGADA' } });
    } else if (accion === 'CANCELAR') {
      await prisma.deuda.update({ where: { id: deuda.id }, data: { estado: 'CANCELADA' } });
    } else {
      return NextResponse.json({ error: 'Acción inválida' }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: 'Error al actualizar deuda' }, { status: 500 });
  }
}