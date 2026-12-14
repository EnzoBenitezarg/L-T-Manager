import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirAdmin } from '@/lib/apiSegura';

// GET /api/auditoria — últimos eventos del negocio activo
export async function GET() {
  const ctxGuard = await exigirAdmin();
  if (ctxGuard instanceof Response) return ctxGuard;
  const { negocio } = ctxGuard;
  try {
    const registros = await prisma.auditoria.findMany({
      where: { negocioId: negocio.id },
      orderBy: { creadoEn: 'desc' },
      take: 100,
      include: { usuario: { select: { email: true, nombre: true } } },
    });
    return NextResponse.json(registros);
  } catch (error) {
    console.error('[auditoria]', error);
    return NextResponse.json({ error: 'Error al obtener la auditoría' }, { status: 500 });
  }
}