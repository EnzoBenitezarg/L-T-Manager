import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

const ESTADOS = ['NUEVO', 'ENVIADO', 'APROBADO', 'VENCIDO', 'COBRADO'];

export async function PATCH(request, { params }) {
  const ctxGuard = await exigirModulo('presupuestos');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const { id } = await params;
    const body = await request.json();
    const { estado } = body;
    if (!ESTADOS.includes(estado)) {
      return NextResponse.json({ error: 'Estado inválido' }, { status: 400 });
    }

    const presupuesto = await prisma.presupuesto.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
      include: { items: true },
    });
    if (!presupuesto) return NextResponse.json({ error: 'Presupuesto no encontrado' }, { status: 404 });

    // Cobrar un presupuesto es plata que entra: se registra la venta una sola
    // vez, para que la caja y el historial no queden con un ingreso fantasma.
    if (estado === 'COBRADO' && presupuesto.estado !== 'COBRADO') {
      const total = presupuesto.items.reduce(
        (acc, it) => acc + Number(it.cantidad) * Number(it.precioUnitario),
        0
      );
      const metodo = String(body.metodo || 'EFECTIVO').toUpperCase();

      await prisma.$transaction(async (tx) => {
        await tx.presupuesto.update({ where: { id: presupuesto.id }, data: { estado } });
        if (total > 0) {
          await tx.venta.create({
            data: {
              negocioId: negocio.id,
              metodo,
              items: {
                create: [
                  {
                    nombre: `Presupuesto #${presupuesto.numero}`,
                    cantidad: 1,
                    precio: total,
                  },
                ],
              },
            },
          });
        }
      });

      return NextResponse.json({ ok: true, cobrado: total });
    }

    const result = await prisma.presupuesto.updateMany({
      where: { id: presupuesto.id, negocioId: negocio.id },
      data: { estado },
    });
    if (result.count === 0) return NextResponse.json({ error: 'Presupuesto no encontrado' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[presupuestos/[id]]', error);
    return NextResponse.json({ error: 'Error al actualizar presupuesto' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const ctxGuard = await exigirModulo('presupuestos');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const { id } = await params;
    await prisma.presupuesto.deleteMany({ where: { id: Number(id), negocioId: negocio.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[presupuestos/[id]]', error);
    return NextResponse.json({ error: 'Error al eliminar presupuesto' }, { status: 500 });
  }
}
