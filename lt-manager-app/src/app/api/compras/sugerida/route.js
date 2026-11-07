import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirNegocio } from '@/lib/apiSegura';
import { itemsSugeridos } from '@/lib/reponer';

// GET /api/compras/sugerida — qué reponer según stock mínimo.
// No crea la compra: devuelve la sugerencia para precargar el formulario.
export async function GET() {
  const ctx = await exigirNegocio();
  if (ctx instanceof Response) return ctx;
  const { negocio } = ctx;

  try {
    const productos = await prisma.producto.findMany({
      where: { negocioId: negocio.id, stockMinimo: { gt: 0 } },
      select: { id: true, nombre: true, stock: true, stockMinimo: true, precio: true },
    });
    const items = itemsSugeridos(productos);
    return NextResponse.json({
      items,
      total: items.length,
      costoEstimado: Math.round(items.reduce((acc, i) => acc + i.costoEstimado, 0) * 100) / 100,
    });
  } catch (error) {
    console.error('compras/sugerida GET', error);
    return NextResponse.json({ error: 'Error al calcular la reposición' }, { status: 500 });
  }
}
