import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirAdmin } from '@/lib/apiSegura';
import { ultimosNDias, getOcupacion, getTasaNoShow, getCLV, getHeatmap } from '@/lib/reportes';

// GET /api/reportes/agenda?dias=30 -> métricas de agenda del período
export async function GET(request) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;

  try {
    const { searchParams } = new URL(request.url);
    const dias = Math.min(180, Math.max(7, Number(searchParams.get('dias')) || 30));

    const desde = new Date();
    desde.setDate(desde.getDate() - (dias - 1));
    desde.setHours(0, 0, 0, 0);

    const [turnos, horarios, servicios] = await Promise.all([
      prisma.turno.findMany({
        where: { negocioId: negocio.id, fecha: { gte: desde } },
        include: {
          servicio: true,
          cliente: { select: { id: true, nombre: true } },
          profesional: { include: { usuario: { select: { nombre: true } } } },
          pago: true,
        },
      }),
      prisma.horario.findMany({ where: { negocioId: negocio.id } }),
      prisma.servicio.findMany({ where: { negocioId: negocio.id }, select: { duracion: true } }),
    ]);

    const listaDias = ultimosNDias(dias);

    return NextResponse.json({
      periodo: { dias, desde },
      ocupacion: getOcupacion(turnos, horarios, servicios, listaDias),
      noShow: getTasaNoShow(turnos),
      clv: getCLV(turnos),
      heatmap: getHeatmap(turnos),
    });
  } catch (error) {
    console.error('[reportes/agenda]', error);
    return NextResponse.json({ error: 'Error al obtener la analítica de agenda' }, { status: 500 });
  }
}
