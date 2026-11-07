import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { estadoMembresia } from '@/lib/membresia';
import { esRubroRetail } from '@/lib/navegacion';
import { diasEntre, ultimosNDias, serieVentas30, statsSerie, topServicios, topProductos } from '@/lib/reportes';
import { toDateString } from '@/lib/fecha';

// Total de ingresos de un set de pagos + ventas
function ingresosDe(pagos, ventas) {
  const pagosTotal = pagos.reduce((s, p) => s + (Number(p.monto) || 0) + (Number(p.propina) || 0), 0);
  const ventasTotal = ventas.reduce(
    (s, v) => s + (v.items || []).reduce((a, it) => a + (Number(it.cantidad) || 0) * (Number(it.precio) || 0), 0),
    0
  );
  return Math.round((pagosTotal + ventasTotal) * 100) / 100;
}

// Variación porcentual entre un período y el anterior (evita dividir por cero)
function variacion(actual, anterior) {
  if (anterior === 0) return actual > 0 ? 100 : 0;
  return Math.round(((actual - anterior) / anterior) * 1000) / 10;
}

export async function GET(request) {
  const ctxGuard = await exigirModulo('dashboard');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const finHoy = new Date();
    finHoy.setHours(23, 59, 59, 999);

    // Rango de análisis del gráfico: presets `?dias=7|30|90` o rango custom `?desde=&hasta=`.
    // Default: últimos 30 días (comportamiento previo).
    const { searchParams } = new URL(request.url);
    const desdeParam = searchParams.get('desde');
    const hastaParam = searchParams.get('hasta');
    const diasParam = parseInt(searchParams.get('dias') || '30', 10);
    let diasList;
    if (desdeParam && hastaParam && desdeParam <= hastaParam) {
      diasList = diasEntre(desdeParam, hastaParam);
    } else {
      const n = [7, 30, 90].includes(diasParam) ? diasParam : 30;
      diasList = ultimosNDias(n);
    }
    const inicioRango = new Date(`${diasList[0]}T00:00:00`);

    const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const inicioMesAnterior = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);

    const [totalClientes, totalServicios, totalProductos, turnosHoy, turnosPendientes, turnosDeuda, deudasAbiertas, stockBajo, productosPorVencer, ventasHoyData, gastosHoy, pagos, ventas] = await Promise.all([
      prisma.cliente.count({ where: { negocioId: negocio.id } }),
      prisma.servicio.count({ where: { negocioId: negocio.id } }),
      prisma.producto.count({ where: { negocioId: negocio.id } }),
      prisma.turno.count({ where: { negocioId: negocio.id, fecha: { gte: hoy, lte: finHoy } } }),
      prisma.turno.count({ where: { negocioId: negocio.id, estado: 'PENDIENTE', fecha: { gte: hoy, lte: finHoy } } }),
      prisma.turno.findMany({
        where: { negocioId: negocio.id, estado: 'FALTA_PAGAR' },
        orderBy: { fecha: 'asc' },
        include: { cliente: true, servicio: true },
      }),
      prisma.deuda.findMany({
        where: { negocioId: negocio.id, estado: 'ABIERTA' },
        orderBy: { creadoEn: 'desc' },
        include: { cliente: true, turno: { include: { servicio: true } } },
      }),
      prisma.producto.findMany({
        where: { negocioId: negocio.id, stockMinimo: { gt: 0 } },
        orderBy: { nombre: 'asc' },
      }).then((ps) => ps.filter((p) => p.stock <= p.stockMinimo)),
      prisma.producto.findMany({
        where: { negocioId: negocio.id, vencimiento: { not: null } },
        orderBy: { vencimiento: 'asc' },
      }).then((ps) => {
        const limite30 = new Date(hoy);
        limite30.setDate(limite30.getDate() + 30);
        return ps
          .filter((p) => p.vencimiento < limite30)
          .map((p) => ({
            id: p.id,
            nombre: p.nombre,
            stock: p.stock,
            vencimiento: p.vencimiento,
            diasParaVencer: Math.round((p.vencimiento.getTime() - hoy.getTime()) / 86400000),
          }));
      }),
      prisma.venta.findMany({
        where: { negocioId: negocio.id, fecha: { gte: hoy, lte: finHoy } },
        include: { items: true },
      }).then((vs) => ({
        cantidad: vs.length,
        total: vs.reduce((sum, v) => sum + v.items.reduce((s, i) => s + i.precio * i.cantidad, 0), 0),
      })),
      prisma.gasto.aggregate({
        where: { negocioId: negocio.id, fecha: { gte: hoy, lte: finHoy } },
        _sum: { monto: true },
      }).then((g) => g._sum.monto || 0),
      prisma.pago.findMany({
        where: { negocioId: negocio.id, fecha: { gte: inicioRango } },
        include: { turno: { include: { servicio: true } } },
        orderBy: { fecha: 'asc' },
      }),
      prisma.venta.findMany({
        where: { negocioId: negocio.id, fecha: { gte: inicioRango } },
        include: { items: true },
        orderBy: { fecha: 'asc' },
      }),
    ]);

    // ─── Ingresos: Hoy / Este mes / Mes anterior / últimos 30 días ───
    const hoyPagos = pagos.filter((p) => toDateString(p.fecha) === toDateString(hoy));
    const hoyVentas = ventas.filter((v) => toDateString(v.fecha) === toDateString(hoy));
    const mesPagos = pagos.filter((p) => p.fecha >= inicioMes);
    const mesVentas = ventas.filter((v) => v.fecha >= inicioMes);
    const mesAntPagos = [];
    const mesAntVentas = [];

    // Necesitamos meses anteriores (fuera del rango de 30 días). Consulta por separado.
    const promesAnt = Promise.all([
      prisma.pago.findMany({
        where: { negocioId: negocio.id, fecha: { gte: inicioMesAnterior, lt: inicioMes } },
        include: { turno: { include: { servicio: true } } },
      }),
      prisma.venta.findMany({
        where: { negocioId: negocio.id, fecha: { gte: inicioMesAnterior, lt: inicioMes } },
        include: { items: true },
      }),
    ]).then(([pA, vA]) => { mesAntPagos.push(...pA); mesAntVentas.push(...vA); });

    const seriesRango = serieVentas30(pagos, ventas, diasList);
    const stats = statsSerie(seriesRango);

    const ingresosHoy = ingresosDe(hoyPagos, hoyVentas);
    const ingresosMes = ingresosDe(mesPagos, mesVentas);

    await promesAnt;

    const ingresosMesAnterior = ingresosDe(mesAntPagos, mesAntVentas);

    // Período anterior de igual largo (para la comparativa del gráfico según el rango)
    const inicioRangoAnterior = new Date(inicioRango);
    inicioRangoAnterior.setDate(inicioRangoAnterior.getDate() - diasList.length);
    const finRangoAnterior = new Date(inicioRango);
    const [rangAntPagos, rangAntVentas] = await Promise.all([
      prisma.pago.findMany({
        where: { negocioId: negocio.id, fecha: { gte: inicioRangoAnterior, lt: finRangoAnterior } },
        include: { turno: { include: { servicio: true } } },
      }),
      prisma.venta.findMany({
        where: { negocioId: negocio.id, fecha: { gte: inicioRangoAnterior, lt: finRangoAnterior } },
        include: { items: true },
      }),
    ]);
    const ingresosRangoAnterior = ingresosDe(rangAntPagos, rangAntVentas);

    const esRetail = esRubroRetail(negocio.rubro);

    const deudoresTurno = turnosDeuda.map((t) => t.id);

    // Saldo real por turno: si tiene deuda ABIERTA manda el saldo de la deuda;
    // si no, se debe el precio del servicio (misma regla que usa Cobros).
    const saldoPorTurno = new Map();
    for (const d of deudasAbiertas) {
      if (!d.turnoId) continue;
      saldoPorTurno.set(d.turnoId, (saldoPorTurno.get(d.turnoId) || 0) + d.saldo);
    }

    const deudores = turnosDeuda.map((t) => ({
      ...t,
      saldo: saldoPorTurno.has(t.id) ? saldoPorTurno.get(t.id) : t.servicio?.precio || 0,
    }));

    for (const d of deudasAbiertas) {
      if (d.turnoId && deudoresTurno.includes(d.turnoId)) continue;
      deudores.push({
        id: `deuda-${d.id}`,
        deudaId: d.id,
        concepto: d.concepto,
        saldo: d.saldo,
        fecha: d.creadoEn,
        cliente: { nombre: d.cliente?.nombre },
        servicio: { nombre: d.turno?.servicio?.nombre || d.concepto },
      });
    }

    const porCobrar = deudores.reduce((sum, d) => sum + (Number(d.saldo) || 0), 0);

    // Top según rubro: servicios (con turnos) vs productos (retail)
    const top = esRetail ? topProductos(ventas).slice(0, 5) : topServicios(pagos).slice(0, 5);

    // Métricas de membresía (GIMNASIO)
    let membresia = null;
    if (negocio.rubro === 'GIMNASIO') {
      const clientesPlanes = await prisma.cliente.findMany({
        where: { negocioId: negocio.id },
        include: {
          turnos: { include: { servicio: true, pago: true } },
        },
      });
      const estadosClientes = clientesPlanes
        .map((c) => ({ cliente: c, estado: estadoMembresia(c.turnos) }))
        .filter((x) => x.estado);
      membresia = {
        activos: estadosClientes.filter((x) => x.estado.estado === 'AL_DIA').length,
        porVencer: estadosClientes.filter((x) => x.estado.estado === 'POR_VENCER').length,
        vencidos: estadosClientes.filter((x) => x.estado.estado === 'VENCIDO').length,
        porVencerLista: estadosClientes
          .filter((x) => x.estado.diasParaVencer >= 0 && x.estado.diasParaVencer <= 7)
          .map((x) => ({
            clienteId: x.cliente.id,
            nombre: x.cliente.nombre,
            vence: x.estado.vence,
            dias: x.estado.diasParaVencer,
            servicio: x.estado.servicio,
          }))
          .sort((a, b) => a.dias - b.dias),
      };
    }

    const proximosTurnos = await prisma.turno.findMany({
      where: { negocioId: negocio.id, fecha: { gte: new Date() }, estado: 'PENDIENTE' },
      orderBy: { fecha: 'asc' },
      take: 5,
      include: { cliente: true, servicio: true },
    });

    // Nuevas reservas online (origen WEB, últimas 48h, sin confirmar)
    const hace48hs = new Date();
    hace48hs.setHours(hace48hs.getHours() - 48);
    const nuevasReservas = await prisma.turno.findMany({
      where: {
        negocioId: negocio.id,
        origen: 'WEB',
        estado: 'PENDIENTE',
        confirmado: false,
        fecha: { gte: hace48hs },
      },
      orderBy: { fecha: 'asc' },
      take: 10,
      include: { cliente: true, servicio: true },
    });

    // ─── Alertas: presupuestos pendientes ───
    const hace2dias = new Date();
    hace2dias.setDate(hace2dias.getDate() - 2);

    const presupuestosPendientes = await prisma.presupuesto.findMany({
      where: {
        negocioId: negocio.id,
        estado: { in: ['NUEVO', 'ENVIADO'] },
        creadoEn: { lt: hace2dias },
      },
      orderBy: { creadoEn: 'asc' },
      take: 10,
      include: { cliente: true },
    });

    return NextResponse.json({
      rubro: negocio.rubro,
      esRetail,
      totalClientes,
      totalServicios,
      totalProductos,
      turnosHoy,
      turnosPendientes,
      proximosTurnos,
      nuevasReservas,
      deudores,
      porCobrar,
      stockBajo,
      productosPorVencer,
      ventasHoy: ventasHoyData,
      gastosHoy,
      membresia,
      // Nuevos KPIs de ingresos
      ingresos: {
        hoy: ingresosHoy,
        mes: ingresosMes,
        mesAnterior: ingresosMesAnterior,
        vsMesAnterior: variacion(ingresosMes, ingresosMesAnterior),
        ultimos30: stats.total,
        promedioDiario: stats.promedio,
        mejorDia: stats.mejor,
        // Comparativa del rango elegido vs período anterior de igual largo
        rangoAnterior: ingresosRangoAnterior,
        vsRangoAnterior: variacion(stats.total, ingresosRangoAnterior),
        tieneRangoAnterior: ingresosRangoAnterior > 0,
      },
      series30: seriesRango.map((d) => ({ label: d.fecha, value: d.total })),
      rango: { desde: diasList[0], hasta: diasList[diasList.length - 1], dias: diasList.length },
      top,
      presupuestosPendientes,
    });
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener estadísticas' }, { status: 500 });
  }
}
