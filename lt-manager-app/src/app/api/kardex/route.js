import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo } from '@/lib/auth';

export async function GET(request) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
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
  } catch {
    return NextResponse.json({ error: 'Error al obtener movimientos' }, { status: 500 });
  }
}
