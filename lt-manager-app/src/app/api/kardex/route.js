import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirAdmin } from '@/lib/apiSegura';

export async function GET(request) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const where = { negocioId: negocio.id };
    const productoIdParam = request.nextUrl.searchParams.get('productoId');
    if (productoIdParam) {
      where.productoId = Number(productoIdParam);
    }
    const movimientos = await prisma.movimientoStock.findMany({
      where,
      orderBy: { fecha: 'desc' },
      take: 300,
      include: { producto: true },
    });
    return NextResponse.json(movimientos);
  } catch (error) {
    console.error('[kardex]', error);
    return NextResponse.json({ error: 'Error al obtener movimientos' }, { status: 500 });
  }
}
