import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo } from '@/lib/auth';
import { parseConfig } from '@/lib/negocioConfig';

// GET /api/recordatorios/pendientes — turnos por avisar dentro de la ventana configurada,
// sin que se haya enviado el aviso todavía.
export async function GET() {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const config = parseConfig(negocio.config);
    const horasAntes = config.recordatorioHorasAntes;
    const ahora = new Date();
    const fin = new Date();
    fin.setHours(fin.getHours() + horasAntes);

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
    return NextResponse.json({ turnos, horasAntes });
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener recordatorios' }, { status: 500 });
  }
}