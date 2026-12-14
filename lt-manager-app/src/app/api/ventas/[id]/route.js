import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';

// PATCH /api/ventas/[id] — anular/devolver una venta
export async function PATCH(request, { params }) {
  const ctx = await exigirModulo('ventas');
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const { id } = await params;
    const body = await request.json();
    const motivo = String(body.motivo || '').trim();
    if (!motivo) {
      return NextResponse.json({ error: 'Indicá un motivo para anular la venta' }, { status: 400 });
    }

    const venta = await prisma.venta.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
      include: { items: true },
    });
    if (!venta) return NextResponse.json({ error: 'Venta no encontrada' }, { status: 404 });
    if (venta.anulado) return NextResponse.json({ error: 'La venta ya fue anulada' }, { status: 400 });

    const anulada = await prisma.$transaction(async (tx) => {
      const marcada = await tx.venta.updateMany({
        where: { id: venta.id, anulado: false },
        data: { anulado: true, motivoAnulacion: motivo, anuladoEn: new Date() },
      });
      if (marcada.count === 0) throw new Error('La venta ya fue anulada');

      const movimientos = [];
      for (const item of venta.items) {
        if (!item.productoId) continue;
        const producto = await tx.producto.findFirst({
          where: { id: item.productoId, negocioId: negocio.id },
        });
        if (!producto) continue;
        const { stock: nuevoStock } = await tx.producto.update({
          where: { id: producto.id },
          data: { stock: { increment: item.cantidad } },
          select: { stock: true },
        });
        movimientos.push({
          tipo: 'DEVOLUCION',
          cantidad: item.cantidad,
          stockResultante: nuevoStock,
          referencia: `Devolución venta #${venta.id}`,
          negocioId: negocio.id,
          productoId: producto.id,
        });
      }
      if (movimientos.length > 0) {
        await tx.movimientoStock.createMany({ data: movimientos });
      }

      return tx.venta.findUnique({
        where: { id: venta.id },
        include: { items: true, miembro: { include: { usuario: { select: { nombre: true } } } } },
      });
    });

    return NextResponse.json(anulada);
  } catch (error) {
    if (error?.message === 'La venta ya fue anulada') {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al anular la venta' }, { status: 500 });
  }
}