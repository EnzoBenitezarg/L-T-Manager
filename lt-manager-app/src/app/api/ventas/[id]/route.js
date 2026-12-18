import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';
import { anularVenta, NoSePuede } from '@/lib/anulaciones';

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
      await anularVenta(tx, { venta, negocioId: negocio.id, motivo });

      return tx.venta.findUnique({
        where: { id: venta.id },
        include: { items: true, miembro: { include: { usuario: { select: { nombre: true } } } } },
      });
    }, { timeout: 15000 });

    return NextResponse.json(anulada);
  } catch (error) {
    if (error instanceof NoSePuede) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al anular la venta' }, { status: 500 });
  }
}