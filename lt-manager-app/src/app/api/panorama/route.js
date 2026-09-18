import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirAdmin } from '@/lib/apiSegura';
import { toDateString } from '@/lib/fecha';
import {
  serieVentas30,
  topServicios,
  topProductos,
  ultimos30Dias,
  statsSerie,
  comisionesPorProfesional,
  ingresosPorMetodo,
} from '@/lib/reportes';

const DIAS_SEMANA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export async function GET() {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const inicio30 = new Date();
    inicio30.setDate(inicio30.getDate() - 29);
    inicio30.setHours(0, 0, 0, 0);

    const [pagos, ventas, miembros, clientes, turnos] = await Promise.all([
      prisma.pago.findMany({
        where: { negocioId: negocio.id },
        include: { turno: { include: { servicio: true } } },
        orderBy: { fecha: 'desc' },
      }),
      prisma.venta.findMany({
        where: { negocioId: negocio.id },
        include: { items: true },
        orderBy: { fecha: 'desc' },
      }),
      prisma.miembro.findMany({
        where: { negocioId: negocio.id },
        include: { usuario: { select: { nombre: true } } },
      }),
      prisma.cliente.findMany({
        where: { negocioId: negocio.id, creadoEn: { gte: inicio30 } },
        select: { creadoEn: true },
      }),
      prisma.turno.findMany({
        where: { negocioId: negocio.id, estado: 'COMPLETADO', fecha: { gte: inicio30 } },
        select: { fecha: true },
      }),
    ]);

    const dias = ultimos30Dias();
    const series30 = serieVentas30(pagos, ventas, dias);

    const nuevosPorDia = Object.fromEntries(dias.map((d) => [d, 0]));
    for (const c of clientes) {
      const d = toDateString(c.creadoEn);
      if (d in nuevosPorDia) nuevosPorDia[d] += 1;
    }

    const turnosSemana = [0, 0, 0, 0, 0, 0, 0];
    for (const t of turnos) turnosSemana[t.fecha.getDay()] += 1;

    return NextResponse.json({
      series30: series30.map((d) => ({ label: d.fecha, value: d.total })),
      stats: statsSerie(series30),
      metodos: ingresosPorMetodo(pagos, ventas),
      topServicios: topServicios(pagos),
      topProductos: topProductos(ventas),
      comisiones: comisionesPorProfesional(pagos, miembros),
      clientesNuevos: dias.map((d) => ({ label: d, value: nuevosPorDia[d] })),
      turnosSemana: DIAS_SEMANA.map((nombre, i) => ({ label: nombre, value: turnosSemana[i] })),
    });
  } catch {
    return NextResponse.json({ error: 'Error al obtener el panorama' }, { status: 500 });
  }
}