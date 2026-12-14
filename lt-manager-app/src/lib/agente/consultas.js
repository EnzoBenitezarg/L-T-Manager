// Consultas de solo lectura de Milo: lo que puede "mirar" del negocio.
//
// Las usan dos caminos:
// - respuestasLocales.js, para contestar preguntas comunes sin gastar IA;
// - /api/agente, cuando el modelo pide datos que no están en el resumen ("consultar").
// Nunca escriben. Todo filtra por negocioId. Devuelven texto corto y ya armado:
// el modelo no tiene que hacer cuentas, solo leer.

import prisma from '@/lib/prisma';
import { totalPago, totalVenta, totalItem, VENTA_VALIDA, redondear } from '@/lib/ingresos';

import { plata, dos, diaCorto, diaLargo, cuantos, textoComisiones } from './textos.js';
const diasDesde = (f) => Math.floor((inicioDelDia() - inicioDelDia(f)) / 86400000);
/** "hoy", "ayer" o "hace 5 días". */
export function haceDias(n) {
  if (n <= 0) return 'hoy';
  if (n === 1) return 'ayer';
  return `hace ${n} días`;
}
const hora = (f) => {
  const d = new Date(f);
  return `${dos(d.getHours())}:${dos(d.getMinutes())}`;
};

export function inicioDelDia(fecha = new Date()) {
  const d = new Date(fecha);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function sumarDias(fecha, dias) {
  const d = new Date(fecha);
  d.setDate(d.getDate() + dias);
  return d;
}

/** "2026-11-03" o "2026-11-03 10:00" a Date local; null si no se entiende. */
export function leerDia(valor) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valor || '').trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

const ESTADO = {
  PENDIENTE: 'pendiente',
  CONFIRMADO: 'confirmado',
  COMPLETADO: 'hecho',
  FALTA_PAGAR: 'falta pagar',
  NO_SHOW: 'no vino',
  CANCELADO: 'cancelado',
};

// --- consultas ------------------------------------------------------------------

/** Turnos de un día, con id: sirven para cobrar o mover sin adivinar. */
export async function agendaDelDia(negocioId, dia) {
  const desde = inicioDelDia(dia);
  const turnos = await prisma.turno.findMany({
    where: { negocioId, fecha: { gte: desde, lt: sumarDias(desde, 1) }, estado: { not: 'CANCELADO' } },
    orderBy: { fecha: 'asc' },
    take: 40,
    select: {
      id: true,
      fecha: true,
      estado: true,
      cliente: { select: { nombre: true } },
      servicio: { select: { nombre: true } },
      pago: { select: { id: true } },
    },
  });
  const cuando = diaLargo(desde);
  if (!turnos.length) return { texto: `El ${cuando} no hay turnos.`, cantidad: 0, turnos };
  const lineas = turnos.map(
    (t) =>
      `- id ${t.id}, ${hora(t.fecha)}, ${t.cliente?.nombre || '?'}, ${t.servicio?.nombre || '?'}, ${ESTADO[t.estado] || t.estado}${t.pago ? ', cobrado' : ''}`
  );
  return { texto: `El ${cuando} hay ${cuantos(turnos.length, 'turno', 'turnos')}:\n${lineas.join('\n')}`, cantidad: turnos.length, turnos };
}

/** Ficha de un cliente: visitas, gasto, deuda y próximo turno. */
export async function fichaCliente(negocioId, termino) {
  const t = String(termino || '').trim();
  if (!t) return { texto: 'Falta el nombre del cliente.' };
  const where = /^\d+$/.test(t)
    ? { negocioId, id: Number(t) }
    : { negocioId, nombre: { contains: t, mode: 'insensitive' } };
  const encontrados = await prisma.cliente.findMany({
    where,
    take: 5,
    select: { id: true, nombre: true, telefono: true, puntos: true, notas: true, creadoEn: true },
  });
  if (!encontrados.length) return { texto: `No hay ningún cliente que se llame «${t}».` };
  const exactos = encontrados.filter((c) => c.nombre.trim().toLowerCase() === t.toLowerCase());
  const lista = exactos.length ? exactos : encontrados;
  if (lista.length > 1) {
    return { texto: `Hay ${lista.length} clientes parecidos a «${t}»: ${lista.map((c) => `${c.nombre} (id ${c.id})`).join(', ')}.` };
  }

  const c = lista[0];
  const ahora = new Date();
  const [pasados, proximo, deudas, ventas, totalTurnos] = await Promise.all([
    prisma.turno.findMany({
      where: { negocioId, clienteId: c.id, fecha: { lt: ahora }, estado: { notIn: ['CANCELADO', 'NO_SHOW'] } },
      orderBy: { fecha: 'desc' },
      take: 200,
      select: {
        fecha: true,
        servicio: { select: { nombre: true } },
        pago: { select: { monto: true, descuento: true, propina: true } },
      },
    }),
    prisma.turno.findFirst({
      where: { negocioId, clienteId: c.id, fecha: { gte: ahora }, estado: { notIn: ['CANCELADO'] } },
      orderBy: { fecha: 'asc' },
      select: { id: true, fecha: true, servicio: { select: { nombre: true } } },
    }),
    prisma.deuda.aggregate({ _sum: { saldo: true }, where: { negocioId, clienteId: c.id, estado: 'ABIERTA' } }),
    // Una venta no guarda el cliente: solo cuentan las que se cobraron con un turno suyo.
    prisma.venta.findMany({ where: { ...VENTA_VALIDA, negocioId, turno: { clienteId: c.id } }, include: { items: true } }),
    prisma.turno.count({ where: { negocioId, clienteId: c.id, estado: 'NO_SHOW' } }),
  ]);

  const gastado =
    pasados.reduce((acc, x) => acc + (x.pago ? totalPago(x.pago) : 0), 0) + ventas.reduce((acc, v) => acc + totalVenta(v), 0);
  const conteo = {};
  for (const x of pasados) {
    const n = x.servicio?.nombre || '?';
    conteo[n] = (conteo[n] || 0) + 1;
  }
  const favorito = Object.entries(conteo).sort((a, b) => b[1] - a[1])[0];
  const ultima = pasados[0];
  const dias = ultima ? diasDesde(ultima.fecha) : null;
  const debe = Number(deudas._sum.saldo) || 0;

  const partes = [`${c.nombre} (id ${c.id})${c.telefono ? `, tel ${c.telefono}` : ', sin teléfono'}.`];
  partes.push(
    ultima
      ? `Vino por última vez el ${diaLargo(ultima.fecha)} (${haceDias(dias)}) a ${ultima.servicio?.nombre || '?'}. Vino ${cuantos(pasados.length, 'vez', 'veces')}.`
      : 'Todavía no vino nunca.'
  );
  if (favorito && favorito[1] > 1) partes.push(`Lo que más se hace: ${favorito[0]} (${cuantos(favorito[1], 'vez', 'veces')}).`);
  if (gastado > 0) partes.push(`Gastó en total ${plata(gastado)}.`);
  partes.push(debe > 0 ? `Debe ${plata(debe)}.` : 'No debe nada.');
  if (totalTurnos) partes.push(`Faltó sin avisar ${cuantos(totalTurnos, 'vez', 'veces')}.`);
  if (c.puntos) partes.push(`Tiene ${c.puntos} puntos.`);
  partes.push(
    proximo
      ? `Próximo turno: id ${proximo.id}, el ${diaLargo(proximo.fecha)} a las ${hora(proximo.fecha)}, ${proximo.servicio?.nombre}.`
      : 'No tiene turnos por venir.'
  );
  if (c.notas) partes.push(`Notas: ${String(c.notas).slice(0, 120)}.`);
  return { texto: partes.join(' '), cliente: c, debe, ultima: ultima?.fecha || null };
}

/** Cómo le fue al negocio entre dos días (hasta incluido). */
export async function resumenPeriodo(negocioId, desde, hasta, { verPlata = true, nombre = null } = {}) {
  const ini = inicioDelDia(desde);
  const fin = sumarDias(inicioDelDia(hasta), 1);
  const rango = { gte: ini, lt: fin };
  const [pagos, ventas, gastos, abonos, turnos] = await Promise.all([
    prisma.pago.findMany({
      where: { negocioId, fecha: rango },
      select: { monto: true, descuento: true, propina: true, turno: { select: { servicio: { select: { nombre: true } } } } },
    }),
    prisma.venta.findMany({ where: { ...VENTA_VALIDA, negocioId, fecha: rango }, include: { items: true } }),
    prisma.gasto.aggregate({ _sum: { monto: true }, where: { negocioId, fecha: rango } }),
    prisma.deudaAbono.aggregate({ _sum: { monto: true }, where: { negocioId, fecha: rango } }),
    prisma.turno.groupBy({ by: ['estado'], where: { negocioId, fecha: rango }, _count: { _all: true } }),
  ]);

  const porServicio = {};
  let servicios = 0;
  for (const p of pagos) {
    const total = totalPago(p);
    servicios += total;
    const n = p.turno?.servicio?.nombre || '?';
    porServicio[n] = porServicio[n] || { veces: 0, plata: 0 };
    porServicio[n].veces += 1;
    porServicio[n].plata += total;
  }
  const porProducto = {};
  let productos = 0;
  for (const v of ventas) {
    for (const it of v.items) {
      const total = totalItem(it);
      productos += total;
      porProducto[it.nombre] = porProducto[it.nombre] || { cantidad: 0, plata: 0 };
      porProducto[it.nombre].cantidad += it.cantidad;
      porProducto[it.nombre].plata += total;
    }
  }
  const gastado = Number(gastos._sum.monto) || 0;
  const fiadoCobrado = Number(abonos._sum.monto) || 0;
  const entro = servicios + productos;
  const estados = Object.fromEntries(turnos.map((t) => [t.estado, t._count._all]));
  const totalTurnos = Object.entries(estados).filter(([e]) => e !== 'CANCELADO').reduce((a, [, n]) => a + n, 0);

  const MES = /^(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)$/;
  const conNombre = nombre && (MES.test(nombre) ? `En ${nombre}` : nombre[0].toUpperCase() + nombre.slice(1));
  const titulo = conNombre ||
    (ini.getTime() === sumarDias(fin, -1).getTime() ? diaCorto(ini) : `Del ${diaCorto(ini)} al ${diaCorto(sumarDias(fin, -1))}`);
  if (!totalTurnos && !entro && !gastado && !fiadoCobrado && !estados.CANCELADO) {
    return { texto: `${titulo}: no hay nada cargado, ni turnos ni cobros ni gastos.`, entro: 0, gastado: 0, totalTurnos: 0 };
  }
  const fallas = [estados.CANCELADO && cuantos(estados.CANCELADO, 'cancelado', 'cancelados'), estados.NO_SHOW && `${estados.NO_SHOW} no ${estados.NO_SHOW === 1 ? 'vino' : 'vinieron'}`].filter(Boolean);
  const lineas = [`${titulo}: ${cuantos(totalTurnos, 'turno', 'turnos')}${fallas.length ? ` (${fallas.join(', ')})` : ''}.`];
  if (verPlata) {
    const queda = entro + fiadoCobrado - gastado;
    lineas.push(
      `Entraron ${plata(entro + fiadoCobrado)}: ${plata(servicios)} por servicios${fiadoCobrado ? `, ${plata(productos)} por productos y ${plata(fiadoCobrado)} de fiado cobrado` : ` y ${plata(productos)} por productos`}. Gastos: ${plata(gastado)}. ${queda >= 0 ? `Quedan ${plata(queda)}.` : `Se gastaron ${plata(-queda)} más de lo que entró.`}`
    );
  }
  const topS = Object.entries(porServicio).sort((a, b) => b[1].veces - a[1].veces).slice(0, 3);
  if (topS.length) {
    lineas.push(`Servicios más hechos: ${topS.map(([n, s]) => `${n} ${cuantos(s.veces, 'vez', 'veces')}${verPlata ? ` (${plata(s.plata)})` : ''}`).join('; ')}.`);
  }
  const topP = Object.entries(porProducto).sort((a, b) => b[1].cantidad - a[1].cantidad).slice(0, 3);
  if (topP.length) {
    lineas.push(`Productos más vendidos: ${topP.map(([n, s]) => `${n} ${s.cantidad} u.${verPlata ? ` (${plata(s.plata)})` : ''}`).join('; ')}.`);
  }
  return { texto: lineas.join('\n'), entro: redondear(entro), gastado, totalTurnos };
}

/** Clientes que vinieron alguna vez y hace más de `dias` que no vuelven. */
export async function clientesInactivos(negocioId, dias = 60) {
  const limite = sumarDias(inicioDelDia(), -Math.max(7, Math.min(730, Number(dias) || 60)));
  const ultimos = await prisma.turno.groupBy({
    by: ['clienteId'],
    where: { negocioId, estado: { notIn: ['CANCELADO', 'NO_SHOW'] }, fecha: { lt: new Date() } },
    _max: { fecha: true },
  });
  // Quien tiene un turno por venir no está perdido.
  const conProximo = new Set(
    (
      await prisma.turno.findMany({
        where: { negocioId, fecha: { gte: new Date() }, estado: { not: 'CANCELADO' } },
        select: { clienteId: true },
      })
    ).map((t) => t.clienteId)
  );
  const perdidos = ultimos
    .filter((u) => u._max.fecha && u._max.fecha < limite && !conProximo.has(u.clienteId))
    .sort((a, b) => b._max.fecha - a._max.fecha);
  if (!perdidos.length) return { texto: `No hay clientes que lleven más de ${dias} días sin venir.`, cantidad: 0 };

  const clientes = await prisma.cliente.findMany({
    where: { negocioId, id: { in: perdidos.slice(0, 12).map((p) => p.clienteId) } },
    select: { id: true, nombre: true, telefono: true },
  });
  const porId = new Map(clientes.map((c) => [c.id, c]));
  const lineas = perdidos.slice(0, 12).map((p) => {
    const c = porId.get(p.clienteId);
    return `- ${c?.nombre || '?'} (id ${p.clienteId}), ${haceDias(diasDesde(p._max.fecha))}${c?.telefono ? '' : ', sin teléfono'}`;
  });
  return {
    texto: `${cuantos(perdidos.length, 'cliente lleva', 'clientes llevan')} más de ${dias} días sin venir${perdidos.length > 12 ? ' (los 12 más recientes)' : ''}:\n${lineas.join('\n')}`,
    cantidad: perdidos.length,
  };
}

/** Quién debe, cuánto y desde cuándo. */
export async function deudores(negocioId) {
  const deudas = await prisma.deuda.findMany({
    where: { negocioId, estado: 'ABIERTA' },
    select: { saldo: true, creadoEn: true, clienteId: true, cliente: { select: { nombre: true } } },
  });
  if (!deudas.length) return { texto: 'Nadie te debe nada.', cantidad: 0, total: 0 };
  const porCliente = new Map();
  for (const d of deudas) {
    const previo = porCliente.get(d.clienteId) || { nombre: d.cliente?.nombre || '?', saldo: 0, desde: d.creadoEn };
    previo.saldo += Number(d.saldo) || 0;
    if (d.creadoEn < previo.desde) previo.desde = d.creadoEn;
    porCliente.set(d.clienteId, previo);
  }
  const lista = [...porCliente.values()].sort((a, b) => b.saldo - a.saldo);
  const total = lista.reduce((a, d) => a + d.saldo, 0);
  const lineas = lista.slice(0, 10).map((d) => `- ${d.nombre}: ${plata(d.saldo)} (desde ${haceDias(diasDesde(d.desde))})`);
  if (lista.length === 1) {
    const d = lista[0];
    return { texto: `Solo te debe ${d.nombre}: ${plata(d.saldo)}, desde ${haceDias(diasDesde(d.desde))}.`, cantidad: 1, total };
  }
  return {
    texto: `Te deben ${plata(total)} entre ${lista.length} ${lista.length === 1 ? 'cliente' : 'clientes'}:\n${lineas.join('\n')}${lista.length > 10 ? `\n(y ${lista.length - 10} más)` : ''}`,
    cantidad: lista.length,
    total,
  };
}

/** Productos en o bajo el mínimo. */
export async function stockBajo(negocioId) {
  const productos = await prisma.producto.findMany({
    where: { negocioId },
    select: { nombre: true, stock: true, stockMinimo: true },
    orderBy: { stock: 'asc' },
  });
  const bajos = productos.filter((p) => Number(p.stockMinimo) > 0 && Number(p.stock) <= Number(p.stockMinimo));
  const sinStock = productos.filter((p) => Number(p.stock) <= 0 && !bajos.includes(p));
  const todos = [...bajos, ...sinStock];
  if (!todos.length) return { texto: 'No hay nada para reponer: todo está por encima del mínimo.', cantidad: 0 };
  return {
    texto: `${todos.length === 1 ? 'Hay 1 producto' : `Hay ${todos.length} productos`} para reponer:\n${todos
      .slice(0, 15)
      .map((p) => `- ${p.nombre}: quedan ${p.stock}${Number(p.stockMinimo) > 0 ? ` (mínimo ${p.stockMinimo})` : ''}`)
      .join('\n')}`,
    cantidad: todos.length,
  };
}

/**
 * Lo que se le debe a cada profesional desde su último cierre.
 * Con `nombre`, solo ese profesional (busca por parte del nombre).
 */
export async function comisiones(negocioId, { nombre = null } = {}) {
  const { comisionesDelNegocio } = await import('@/lib/comisiones');
  const { pendientes } = await comisionesDelNegocio(negocioId, { cierresMax: 200 });
  return textoComisiones(pendientes, nombre);
}

// --- catálogo para el modelo ------------------------------------------------------

// Lo que el modelo puede pedir con "consultar". Se corren sin aprobación porque
// solo leen; las de plata se omiten para quien no la puede ver.
export const CONSULTAS = {
  cliente: { args: 'nombre*', plata: false, correr: (n, a) => fichaCliente(n, a.nombre ?? a.cliente ?? a.id) },
  agenda: {
    args: "dia* ('AAAA-MM-DD')",
    plata: false,
    correr: (n, a) => {
      const d = leerDia(a.dia ?? a.fecha);
      return d ? agendaDelDia(n, d) : { texto: 'No entendí el día.' };
    },
  },
  periodo: {
    args: "desde* y hasta* ('AAAA-MM-DD')",
    plata: true,
    correr: (n, a, o) => {
      const d = leerDia(a.desde);
      const h = leerDia(a.hasta ?? a.desde);
      return d && h ? resumenPeriodo(n, d, h, o) : { texto: 'No entendí las fechas.' };
    },
  },
  inactivos: { args: 'dias (60 si no lo dijo)', plata: false, correr: (n, a) => clientesInactivos(n, a.dias) },
  deudores: { args: 'nada', plata: false, correr: (n) => deudores(n) },
  stock: { args: 'nada', plata: false, correr: (n) => stockBajo(n) },
  comisiones: { args: 'nombre del profesional (opcional)', plata: true, correr: (n, a) => comisiones(n, { nombre: a.nombre ?? null }) },
};

export const MAX_CONSULTAS = 3;

export function catalogoConsultas() {
  return Object.entries(CONSULTAS)
    .map(([nombre, c]) => `- ${nombre}: ${c.args}`)
    .join('\n');
}

/** Corre lo que pidió el modelo y devuelve un solo bloque de texto. */
export async function correrConsultas(negocioId, pedidas, { verPlata = true } = {}) {
  const lista = Array.isArray(pedidas) ? pedidas.slice(0, MAX_CONSULTAS) : [];
  const partes = [];
  for (const p of lista) {
    const nombre = String(p?.q ?? p?.consulta ?? p?.tipo ?? '');
    const def = CONSULTAS[nombre];
    if (!def) continue;
    if (def.plata && !verPlata) {
      partes.push(`${nombre}: no tienes permiso para ver plata.`);
      continue;
    }
    try {
      const r = await def.correr(negocioId, p.args && typeof p.args === 'object' ? p.args : {}, { verPlata });
      partes.push(r.texto);
    } catch (error) {
      console.error('[agente] consulta falló:', nombre, error?.message);
      partes.push(`${nombre}: no pude leer esos datos.`);
    }
  }
  return partes.join('\n\n');
}
