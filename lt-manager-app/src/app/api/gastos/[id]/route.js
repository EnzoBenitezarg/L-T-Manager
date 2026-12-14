import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirAdmin } from '@/lib/apiSegura';

export async function PUT(request, { params }) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const { id } = await params;
    const gastoId = Number(id);
    const body = await request.json();

    const datos = {};
    if (body.concepto !== undefined) datos.concepto = String(body.concepto).trim();
    if (body.monto !== undefined) {
      const monto = Number(body.monto);
      if (!Number.isFinite(monto) || monto < 0) {
        return NextResponse.json({ error: 'Monto inválido' }, { status: 400 });
      }
      datos.monto = monto;
    }
    if (body.categoria !== undefined) datos.categoria = String(body.categoria).trim() || 'OTROS';
    if (body.fecha !== undefined) {
      const fecha = new Date(body.fecha);
      if (Number.isNaN(fecha.getTime())) {
        return NextResponse.json({ error: 'Fecha inválida' }, { status: 400 });
      }
      datos.fecha = fecha;
    }

    if (Object.keys(datos).length === 0) {
      return NextResponse.json({ error: 'No enviaste ningún campo para actualizar' }, { status: 400 });
    }

    const gasto = await prisma.gasto.findFirst({ where: { id: gastoId, negocioId: negocio.id } });
    if (!gasto) {
      return NextResponse.json({ error: 'Gasto no encontrado' }, { status: 404 });
    }

    const actualizado = await prisma.gasto.update({
      where: { id: gastoId },
      data: datos,
    });
    return NextResponse.json({ ok: true, gasto: actualizado });
  } catch (error) {
    console.error('[gastos/[id]]', error);
    return NextResponse.json({ error: 'Error al actualizar gasto' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const { id } = await params;
    await prisma.gasto.deleteMany({ where: { id: Number(id), negocioId: negocio.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[gastos/[id]]', error);
    return NextResponse.json({ error: 'Error al eliminar gasto' }, { status: 500 });
  }
}
