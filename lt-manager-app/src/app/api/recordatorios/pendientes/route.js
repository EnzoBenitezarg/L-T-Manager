import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo } from '@/lib/auth';

// GET /api/recordatorios/pendientes — turnos en las próximas 24h activos sin avisar
export async function GET() {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const ahora = new Date();
    const fin = new Date();
    fin.setHours(fin.getHours() + 24);

    const turnos = await prisma.turno.findMany({
      where: {
        negocioId: negocio.id,
        estado: 'PENDIENTE',
        fecha: { gte: ahora, lte: fin },
        recordatorioEnviadoEn: null,
      },
      orderBy: { fecha: 'asc' },
      include: { cliente: true, servicio: true },
    });
    return NextResponse.json(turnos);
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener recordatorios' }, { status: 500 });
  }
}