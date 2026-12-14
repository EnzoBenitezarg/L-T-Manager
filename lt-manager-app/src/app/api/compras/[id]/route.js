import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirAdmin } from '@/lib/apiSegura';

// PATCH /api/compras/[id] — registrar un abono a una compra a crédito
// body: { monto }
export async function PATCH(request, { params }) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const { id } = await params;
    const compra = await prisma.compra.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
    });
    if (!compra) return NextResponse.json({ error: 'Compra no encontrada' }, { status: 404 });
    if (Number(compra.saldo || 0) <= 0) {
      return NextResponse.json({ error: 'La compra ya está pagada' }, { status: 400 });
    }

    const body = await request.json();
    const { monto } = body;
    const montoNum = Number(monto);
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      return NextResponse.json({ error: 'El monto debe ser mayor a 0' }, { status: 400 });
    }

    const nuevoSaldo = Math.max(0, Number(compra.saldo || 0) - montoNum);
    const pagada = nuevoSaldo <= 0;

    const [, actualizada] = await prisma.$transaction([
      prisma.abonoCompra.create({
        data: {
          compraId: compra.id,
          negocioId: negocio.id,
          monto: montoNum,
          metodo: body.metodo || 'EFECTIVO',
        },
      }),
      prisma.compra.update({
        where: { id: compra.id },
        data: {
          saldo: pagada ? 0 : nuevoSaldo,
          estado: pagada ? 'PAGADA' : 'PARCIAL',
        },
        include: {
          proveedor: true,
          items: true,
          abonos: { orderBy: { fecha: 'desc' } },
        },
      }),
    ]);

    return NextResponse.json(actualizada);
  } catch (error) {
    console.error('[compras/[id]]', error);
    return NextResponse.json({ error: 'Error al registrar el abono' }, { status: 500 });
  }
}