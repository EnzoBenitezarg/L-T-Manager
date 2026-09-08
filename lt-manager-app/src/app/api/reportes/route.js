import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo } from '@/lib/auth';
import { serieVentas30, topServicios, topProductos, ultimos30Dias, statsSerie, comisionesPorProfesional } from '@/lib/reportes';
import { toDateString } from '@/lib/fecha';

function diasEntre(desde, hasta) {
  const dias = [];
  const cur = new Date(desde);
  cur.setHours(0, 0, 0, 0);
  const fin = new Date(hasta);
  fin.setHours(0, 0, 0, 0);
  while (cur <= fin) {
    dias.push(toDateString(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return dias;
}

export async function GET(request) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const { searchParams } = request.nextUrl;
    const desde = searchParams.get('desde');
    const hasta = searchParams.get('hasta');
    const useRango = desde && hasta;

    const dateWherePagos = useRango ? { gte: new Date(desde + 'T00:00:00'), lte: new Date(hasta + 'T23:59:59.999') } : undefined;
    const dateWhereVentas = useRango ? { gte: new Date(desde + 'T00:00:00'), lte: new Date(hasta + 'T23:59:59.999') } : undefined;

    const [pagos, ventas, miembros] = await Promise.all([
      prisma.pago.findMany({
        where: { negocioId: negocio.id, ...(dateWherePagos ? { fecha: dateWherePagos } : {}) },
        include: { turno: { include: { servicio: true } } },
        orderBy: { fecha: 'desc' },
      }),
      prisma.venta.findMany({
        where: { negocioId: negocio.id, ...(dateWhereVentas ? { fecha: dateWhereVentas } : {}) },
        include: { items: true },
        orderBy: { fecha: 'desc' },
      }),
      prisma.miembro.findMany({
        where: { negocioId: negocio.id },
        include: { usuario: { select: { nombre: true } } },
      }),
    ]);

    let series30;
    if (useRango) {
      const dias = diasEntre(new Date(desde), new Date(hasta));
      series30 = serieVentas30(pagos, ventas, dias);
    } else {
      series30 = serieVentas30(pagos, ventas, ultimos30Dias());
    }

    return NextResponse.json({
      series30: series30.map((d) => ({ label: d.fecha, value: d.total })),
      stats: statsSerie(series30),
      topServicios: topServicios(pagos),
      topProductos: topProductos(ventas),
      comisiones: comisionesPorProfesional(pagos, miembros),
      rango: useRango ? { desde, hasta } : null,
    });
  } catch {
    return NextResponse.json({ error: 'Error al obtener reportes' }, { status: 500 });
  }
}