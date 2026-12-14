import { exigirNegocio } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/puntos — historial de movimientos de puntos del negocio
// Query opcional: ?clienteId=1 para limitar a un cliente
export async function GET(request) {
  const ctxGuard = await exigirNegocio();
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const { searchParams } = new URL(request.url);
    const clienteId = Number(searchParams.get('clienteId'));

    const where = { negocioId: negocio.id };
    if (Number.isFinite(clienteId) && clienteId > 0) where.clienteId = clienteId;

    const movimientos = await prisma.movimientoPuntos.findMany({
      where,
      orderBy: { creadoEn: 'desc' },
      take: 100,
      include: { cliente: { select: { id: true, nombre: true } } },
    });
    return NextResponse.json(movimientos);
  } catch (error) {
    console.error('[puntos]', error);
    return NextResponse.json({ error: 'Error al obtener movimientos de puntos' }, { status: 500 });
  }
}
