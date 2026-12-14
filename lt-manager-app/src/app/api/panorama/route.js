import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { VENTA_VALIDA } from '@/lib/ingresos';
import { exigirAdmin } from '@/lib/apiSegura';
import { toDateString } from '@/lib/fecha';
import {
  serieVentas30,
  serieMensual,
  topServicios,
  topProductos,
  ultimosNDias,
  ultimos30Dias,
  diasEntre,
  statsSerie,
  comisionesPorProfesional,
  ingresosPorMetodo,
} from '@/lib/reportes';

const DIAS_SEMANA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export async function GET(request) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    // Rango de análisis: presets `?dias=7|30|90` o custom `?desde=&hasta=`. Default: 30 días.
    const { searchParams } = new URL(request.url);
    const desdeParam = searchParams.get('desde');
    const hastaParam = searchParams.get('hasta');
    const diasParam = parseInt(searchParams.get('dias') || '30', 10);
    let diasList;
    if (desdeParam && hastaParam && desdeParam <= hastaParam) {
      diasList = diasEntre(desdeParam, hastaParam);
    } else {
      diasList = ultimosNDias([7, 30, 90].includes(diasParam) ? diasParam : 30);
    }
    const inicioRango = new Date(`${diasList[0]}T00:00:00`);

    const inicio7 = new Date();
    inicio7.setDate(inicio7.getDate() - 6);
    inicio7.setHours(0, 0, 0, 0);

    const [pagos, ventas, miembros, clientes, turnos, turnosUltimaSemana, deudas, clientesConTurnos, totalClientes] =
      await Promise.all([
        prisma.pago.findMany({
          where: { negocioId: negocio.id },
          include: { turno: { include: { servicio: true } } },
          orderBy: { fecha: 'desc' },
        }),
        prisma.venta.findMany({
          where: { ...VENTA_VALIDA, negocioId: negocio.id },
          include: { items: true },
          orderBy: { fecha: 'desc' },
        }),
        prisma.miembro.findMany({
          where: { negocioId: negocio.id },
          include: { usuario: { select: { nombre: true } } },
        }),
        prisma.cliente.findMany({
          where: { negocioId: negocio.id, creadoEn: { gte: inicioRango } },
          select: { creadoEn: true },
        }),
        prisma.turno.findMany({
          where: { negocioId: negocio.id, estado: 'COMPLETADO', fecha: { gte: inicioRango } },
          select: { fecha: true },
        }),
        prisma.turno.findMany({
          where: { negocioId: negocio.id, estado: { not: 'CANCELADO' }, fecha: { gte: inicio7 } },
          select: { estado: true },
        }),
        prisma.deuda.findMany({
          where: { negocioId: negocio.id, estado: 'ABIERTA', saldo: { gt: 0 } },
          select: { saldo: true, clienteId: true },
        }),
        prisma.turno.findMany({
          where: { negocioId: negocio.id, estado: { not: 'CANCELADO' }, fecha: { gte: inicioRango } },
          distinct: ['clienteId'],
          select: { clienteId: true },
        }),
        prisma.cliente.count({ where: { negocioId: negocio.id } }),
      ]);

    // Todo lo que se muestra es del rango elegido; solo la comparación por mes mira más atrás.
    const dias = new Set(diasList);
    const enRango = (x) => dias.has(toDateString(x.fecha));
    const pagosRango = pagos.filter(enRango);
    const ventasRango = ventas.filter(enRango);

    const series30 = serieVentas30(pagos, ventas, diasList);

    const nuevosPorDia = Object.fromEntries(diasList.map((d) => [d, 0]));
    for (const c of clientes) {
      const d = toDateString(c.creadoEn);
      if (d in nuevosPorDia) nuevosPorDia[d] += 1;
    }

    const turnosPorDiaSemana = [0, 0, 0, 0, 0, 0, 0];
    for (const t of turnos.filter(enRango)) turnosPorDiaSemana[t.fecha.getDay()] += 1;

    // ─── Resumen en palabras (contrato en ResumenEnPalabras.jsx) ───
    // La comparativa semana actual vs anterior se calcula siempre sobre los últimos 14 días
    // reales (independiente del rango elegido), igual que antes.
    const sumar = (arr) => arr.reduce((a, d) => a + d.total, 0);
    const seriesSemana = serieVentas30(pagos, ventas, ultimos30Dias());
    const ingresosSemana = Math.round(sumar(seriesSemana.slice(-7)) * 100) / 100;
    const ingresosSemanaAnterior = Math.round(sumar(seriesSemana.slice(-14, -7)) * 100) / 100;

    let noShow = null;
    let totalTurnosSemana = null;
    if (turnosUltimaSemana.length > 0) {
      const noShows = turnosUltimaSemana.filter((t) => t.estado === 'NO_SHOW').length;
      noShow = Math.round((noShows / turnosUltimaSemana.length) * 1000) / 10;
      totalTurnosSemana = turnosUltimaSemana.length;
    }

    const deudaTotal = Math.round(
      deudas.reduce((a, d) => a + (Number(d.saldo) || 0), 0) * 100
    ) / 100;
    const cantidadDeudores = new Set(deudas.map((d) => d.clienteId).filter(Boolean)).size;
    const clientesConTurnosActivos = clientesConTurnos.filter((c) => c.clienteId !== null).length;
    const clientesEnRiesgo = Math.max(0, totalClientes - clientesConTurnosActivos);

    const resumen = {};
    if (ingresosSemana > 0) {
      resumen.ingresosSemana = ingresosSemana;
      resumen.ingresosSemanaAnterior = ingresosSemanaAnterior;
    }
    if (noShow !== null) {
      resumen.noShow = noShow;
      resumen.totalTurnosSemana = totalTurnosSemana;
    }
    if (deudaTotal > 0) {
      resumen.deudaTotal = deudaTotal;
      resumen.cantidadDeudores = cantidadDeudores;
    }
    if (clientesEnRiesgo > 0) {
      resumen.clientesEnRiesgo = { cantidad: clientesEnRiesgo, mesesSinVolver: 1 };
    }

    return NextResponse.json({
      series30: series30.map((d) => ({ label: d.fecha, value: d.total })),
      stats: statsSerie(series30),
      metodos: ingresosPorMetodo(pagosRango, ventasRango),
      topServicios: topServicios(pagosRango),
      topProductos: topProductos(ventasRango),
      comisiones: comisionesPorProfesional(pagosRango, miembros),
      clientesNuevos: diasList.map((d) => ({ label: d, value: nuevosPorDia[d] })),
      turnosSemana: DIAS_SEMANA.map((nombre, i) => ({ label: nombre, value: turnosPorDiaSemana[i] })),
      meses: serieMensual(pagos, ventas, 6),
      rango: { desde: diasList[0], hasta: diasList[diasList.length - 1], dias: diasList.length },
      resumen,
    });
  } catch (error) {
    console.error('[panorama]', error);
    return NextResponse.json({ error: 'Error al obtener el panorama' }, { status: 500 });
  }
}