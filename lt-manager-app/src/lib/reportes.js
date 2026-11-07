import { toDateString } from './fecha';
import { formatearMonto } from './formato';

const ETIQUETAS_METODO = {
  EFECTIVO: 'Efectivo',
  TRANSFERENCIA: 'Transferencia',
  TARJETA: 'Tarjeta',
  MERCADO_PAGO: 'Mercado Pago',
};

// Últimos 30 días (incluido hoy) como array 'YYYY-MM-DD'
export function ultimos30Dias(desde = new Date()) {
  const dias = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(desde);
    d.setDate(d.getDate() - i);
    dias.push(toDateString(d));
  }
  return dias;
}

// Últimos n días (incluido hoy) como array 'YYYY-MM-DD'
export function ultimosNDias(n, desde = new Date()) {
  const dias = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(desde);
    d.setDate(d.getDate() - i);
    dias.push(toDateString(d));
  }
  return dias;
}

// F4: factor de descuento por ítem (descuento % 0..100) -> 0..1
// Un ítem con desc 20% suma 0.8 de su valor.
function factorDescuento(item) {
  const d = Number(item && item.descuento) || 0;
  const clamp = Math.min(100, Math.max(0, d));
  return 1 - clamp / 100;
}

function totalVenta(v) {
  return (v.items || []).reduce(
    (acc, it) => acc + Number(it.cantidad) * Number(it.precio) * factorDescuento(it),
    0
  );
}

// Margen bruto de un listado de ventas: sum((precio - costo) * cantidad) y su % sobre el total vendido
export function margenBruto(ventas) {
  let margen = 0;
  let total = 0;
  for (const v of ventas || []) {
    for (const it of v.items || []) {
      const cantidad = Number(it.cantidad) || 0;
      const precio = Number(it.precio) || 0;
      const costo = it.costo == null ? 0 : Number(it.costo) || 0;
      const factor = factorDescuento(it);
      margen += cantidad * (precio * factor - costo);
      total += cantidad * precio * factor;
    }
  }
  return {
    total: Math.round(margen * 100) / 100,
    totalVenta: Math.round(total * 100) / 100,
    pct: total > 0 ? Math.round((margen / total) * 1000) / 10 : 0,
  };
}

// Días 'YYYY-MM-DD' inclusivos entre dos fechas (para rangos custom en reportes)
export function diasEntre(desde, hasta) {
  const a = new Date(`${desde}T12:00:00`);
  const b = new Date(`${hasta}T12:00:00`);
  const inicio = a <= b ? a : b;
  const fin = a <= b ? b : a;
  const dias = [];
  const d = new Date(inicio);
  while (d <= fin) {
    dias.push(toDateString(d));
    d.setDate(d.getDate() + 1);
  }
  return dias;
}

// Serie de ingresos por mes (últimos `meses` incluido el actual) para comparativas mes a mes
export function serieMensual(pagos, ventas, meses = 6, desde = new Date()) {
  const hoy = new Date(desde);
  const claveMes = (f) => `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`;
  const etiquetas = {};
  const porMes = {};
  const claves = [];
  for (let i = meses - 1; i >= 0; i--) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    const clave = claveMes(d);
    const mes = d.toLocaleDateString('es-AR', { month: 'short' });
    etiquetas[clave] = d.getFullYear() === hoy.getFullYear() ? mes : `${mes} '${String(d.getFullYear()).slice(2)}`;
    porMes[clave] = 0;
    claves.push(clave);
  }
  const montoPago = (p) => Number(p.monto) + Number(p.propina || 0);
  for (const p of pagos || []) {
    const clave = claveMes(new Date(p.fecha));
    if (clave in porMes) porMes[clave] += montoPago(p);
  }
  for (const v of ventas || []) {
    const clave = claveMes(new Date(v.fecha));
    if (clave in porMes) porMes[clave] += totalVenta(v);
  }
  return claves.map((c) => ({ label: etiquetas[c], value: Math.round(porMes[c] * 100) / 100 }));
}

// Serie de ingresos por día (cobros de turnos + ventas de productos) para los últimos 30 días
export function serieVentas30(pagos, ventas, dias) {
  const porDia = Object.fromEntries(dias.map((d) => [d, 0]));
  for (const p of pagos || []) {
    const d = toDateString(p.fecha);
    if (d in porDia) porDia[d] += Number(p.monto) + Number(p.propina || 0);
  }
  for (const v of ventas || []) {
    const d = toDateString(v.fecha);
    if (d in porDia) porDia[d] += totalVenta(v);
  }
  return dias.map((d) => ({ fecha: d, total: Math.round(porDia[d] * 100) / 100 }));
}

// Ingresos agrupados por método de pago (cobros de turnos + ventas de productos)
export function ingresosPorMetodo(pagos, ventas) {
  const mapa = new Map();
  for (const p of pagos || []) {
    const metodo = p.metodo || 'EFECTIVO';
    mapa.set(metodo, (mapa.get(metodo) || 0) + (Number(p.monto) || 0) + (Number(p.propina) || 0));
  }
  for (const v of ventas || []) {
    const metodo = v.metodo || 'EFECTIVO';
    mapa.set(metodo, (mapa.get(metodo) || 0) + totalVenta(v));
  }
  return [...mapa.entries()]
    .filter(([, total]) => total > 0)
    .map(([metodo, total]) => ({ label: ETIQUETAS_METODO[metodo] || metodo, value: Math.round(total * 100) / 100 }))
    .sort((a, b) => b.value - a.value);
}

// Top de servicios por monto cobrado (agrupa los cobros de cada turno por servicio)
export function topServicios(pagos) {
  const mapa = new Map();
  for (const p of pagos || []) {
    const s = p.turno?.servicio;
    if (!s) continue;
    const t = mapa.get(s.id) || { nombre: s.nombre, cantidad: 0, total: 0 };
    t.cantidad += 1;
    t.total += Number(p.monto) || 0;
    mapa.set(s.id, t);
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total);
}

// Top de productos vendidos (agrupa los items de todas las ventas)
export function topProductos(ventas) {
  const mapa = new Map();
  for (const v of ventas || []) {
    for (const it of v.items || []) {
      const clave = it.productoId || it.nombre;
      const t = mapa.get(clave) || { nombre: it.nombre, cantidad: 0, total: 0 };
      t.cantidad += Number(it.cantidad) || 0;
      t.total += (Number(it.cantidad) || 0) * (Number(it.precio) || 0) * factorDescuento(it);
      mapa.set(clave, t);
    }
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total);
}

// Estadísticas resumidas de una serie diaria
export function statsSerie(serie) {
  const totals = serie.map((d) => d.total);
  const total = totals.reduce((a, b) => a + b, 0);
  const conVentas = totals.filter((t) => t > 0).length;
  const mejor = conVentas ? Math.max(...totals) : 0;
  return { total, conVentas, mejor, promedio: serie.length ? total / serie.length : 0 };
}

// Comisiones acumuladas por profesional (a partir de los pagos guardados)
export function comisionesPorProfesional(pagos, miembros) {
  const mapa = new Map();
  for (const m of miembros || []) {
    mapa.set(m.id, {
      id: m.id,
      nombre: m.usuario?.nombre || m.nombre,
      color: m.color,
      base: 0,
      comision: 0,
      propina: 0,
      cantidad: 0,
    });
  }
  for (const p of pagos || []) {
    if (!p.profesionalId) continue;
    const t = mapa.get(p.profesionalId);
    if (!t) continue;
    t.base += Number(p.monto) || 0;
    t.comision += Number(p.comision) || 0;
    t.propina += Number(p.propina) || 0;
    t.cantidad += 1;
  }
  return [...mapa.values()]
    .filter((m) => m.cantidad > 0)
    .sort((a, b) => b.comision - a.comision);
}

// Comisiones todavía no cerradas, por profesional. Un pago queda pendiente
// mientras su fecha sea posterior al último cierre del profesional.
export function comisionesPendientes(pagos, miembros, cierres) {
  const ultimoCierre = new Map();
  for (const c of cierres || []) {
    const prev = ultimoCierre.get(c.miembroId);
    if (!prev || new Date(c.hasta) > new Date(prev)) ultimoCierre.set(c.miembroId, c.hasta);
  }

  const mapa = new Map();
  for (const m of miembros || []) {
    mapa.set(m.id, {
      id: m.id,
      nombre: m.usuario?.nombre || m.nombre,
      color: m.color,
      porcentaje: m.porcentajeComision,
      base: 0,
      comision: 0,
      propina: 0,
      cantidad: 0,
      desde: null,
    });
  }

  for (const p of pagos || []) {
    if (!p.profesionalId) continue;
    const t = mapa.get(p.profesionalId);
    if (!t) continue;
    const corte = ultimoCierre.get(t.id);
    if (corte && new Date(p.fecha) <= new Date(corte)) continue;
    t.base += Number(p.monto) || 0;
    t.comision += Number(p.comision) || 0;
    t.propina += Number(p.propina) || 0;
    t.cantidad += 1;
    if (!t.desde || new Date(p.fecha) < new Date(t.desde)) t.desde = p.fecha;
  }

  const ahora = new Date();
  return [...mapa.values()]
    .filter((m) => m.cantidad > 0 && m.comision > 0)
    .map((m) => ({ ...m, desde: m.desde || ahora, hasta: ahora }))
    .sort((a, b) => b.comision - a.comision);
}

const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

// Ocupación diaria: turnos completados sobre los slots disponibles según horario.
export function getOcupacion(turnos, horarios, servicios, dias) {
  const duraciones = (servicios || []).map((s) => Number(s.duracion) || 0).filter((d) => d > 0);
  const duracionProm = duraciones.length
    ? duraciones.reduce((a, b) => a + b, 0) / duraciones.length
    : 30;

  const porDia = Object.fromEntries(dias.map((d) => [d, 0]));
  for (const t of turnos || []) {
    if (t.estado !== 'COMPLETADO') continue;
    const d = toDateString(t.fecha);
    if (d in porDia) porDia[d] += 1;
  }

  const horarioPorDia = new Map();
  for (const h of horarios || []) horarioPorDia.set(h.diaSemana, h);

  return dias.map((d) => {
    const dow = new Date(`${d}T12:00:00`).getDay();
    const horario = horarioPorDia.get(dow);
    let slots = 0;
    if (horario?.abierto && horario.apertura && horario.cierre) {
      const [ha, ma] = horario.apertura.split(':').map(Number);
      const [hc, mc] = horario.cierre.split(':').map(Number);
      const minutos = hc * 60 + mc - (ha * 60 + ma);
      slots = minutos > 0 ? Math.max(1, Math.round(minutos / duracionProm)) : 0;
    }
    const completados = porDia[d];
    const pct = slots ? Math.min(100, Math.round((completados / slots) * 100)) : 0;
    return { label: d, value: pct, completados, slots };
  });
}

// Tasa de no-show global y por profesional (sobre turnos no cancelados).
export function getTasaNoShow(turnos) {
  const considerados = (turnos || []).filter((t) => t.estado !== 'CANCELADO');
  const noShows = considerados.filter((t) => t.estado === 'NO_SHOW');
  const global = considerados.length
    ? Math.round((noShows.length / considerados.length) * 1000) / 10
    : 0;

  const mapa = new Map();
  for (const t of considerados) {
    const id = t.profesionalId || 0;
    const m = mapa.get(id) || {
      id,
      nombre: t.profesional?.usuario?.nombre || 'Sin asignar',
      total: 0,
      noShow: 0,
    };
    m.total += 1;
    if (t.estado === 'NO_SHOW') m.noShow += 1;
    mapa.set(id, m);
  }

  const porProfesional = [...mapa.values()]
    .map((m) => ({ ...m, tasa: Math.round((m.noShow / m.total) * 1000) / 10 }))
    .sort((a, b) => b.tasa - a.tasa);

  return { global, total: considerados.length, noShow: noShows.length, porProfesional };
}

// Ranking de clientes por gasto y frecuencia (CLV básico).
export function getCLV(turnos) {
  const mapa = new Map();
  for (const t of turnos || []) {
    if (!t.clienteId || t.estado === 'CANCELADO') continue;
    const m = mapa.get(t.clienteId) || {
      id: t.clienteId,
      nombre: t.cliente?.nombre || 'Cliente',
      visitas: 0,
      gasto: 0,
      ultima: null,
    };
    if (t.estado === 'COMPLETADO') m.visitas += 1;
    m.gasto += Number(t.pago?.monto || 0) + Number(t.pago?.propina || 0);
    if (!m.ultima || new Date(t.fecha) > new Date(m.ultima)) m.ultima = t.fecha;
    mapa.set(t.clienteId, m);
  }
  return [...mapa.values()]
    .filter((c) => c.visitas > 0 || c.gasto > 0)
    .sort((a, b) => b.gasto - a.gasto)
    .slice(0, 10);
}

// Matriz 7x24 de turnos por día de semana y hora (para el heatmap).
export function getHeatmap(turnos) {
  const matriz = Array.from({ length: 7 }, () => new Array(24).fill(0));
  let max = 0;
  for (const t of turnos || []) {
    if (t.estado === 'CANCELADO') continue;
    const f = new Date(t.fecha);
    const d = f.getDay();
    const h = f.getHours();
    matriz[d][h] += 1;
    if (matriz[d][h] > max) max = matriz[d][h];
  }

  let primera = 24;
  let ultima = -1;
  for (let h = 0; h < 24; h++) {
    if (matriz.some((fila) => fila[h] > 0)) {
      if (h < primera) primera = h;
      if (h > ultima) ultima = h;
    }
  }
  let minH = 8;
  let maxH = 20;
  if (ultima >= primera) {
    minH = Math.max(0, primera - 1);
    maxH = Math.min(23, ultima + 1);
  }

  const horas = [];
  for (let h = minH; h <= maxH; h++) horas.push(h);
  const grid = matriz.map((fila) => fila.slice(minH, maxH + 1));

  return { dias: DIAS_CORTOS, horas, grid, max };
}

// ─── Resumen en palabras ─────────────────────────────────────
// Convierte métricas ya resueltas (ver contrato en ResumenEnPalabras.jsx)
// en frases simples para el dueño. Devuelve un array de tarjetas:
//   { id, icono, titulo, texto, destacado?, accion?, href? }
// `destacado` son substrings de `texto` que el componente resalta.

function aNumero(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// Porcentaje legible: entero sin decimales, si no con 1 decimal (ej 12 o 12.5)
function pctLegible(n) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function resumenEnPalabras(datos = {}) {
  const acciones = datos.acciones || {};
  const items = [];

  const ingresos = aNumero(datos.ingresosSemana);
  if (ingresos !== null) {
    const prev = aNumero(datos.ingresosSemanaAnterior);
    let texto;
    const destacado = [formatearMonto(ingresos)];
    if (prev !== null) {
      const diff = ingresos - prev;
      if (diff > 0) {
        texto = `Esta semana vendiste ${formatearMonto(ingresos)}, ${formatearMonto(diff)} más que la anterior.`;
        destacado.push(formatearMonto(diff));
      } else if (diff < 0) {
        texto = `Esta semana vendiste ${formatearMonto(ingresos)}, ${formatearMonto(-diff)} menos que la anterior.`;
        destacado.push(formatearMonto(-diff));
      } else {
        texto = `Esta semana vendiste ${formatearMonto(ingresos)}, igual que la anterior.`;
      }
    } else {
      texto = `Esta semana vendiste ${formatearMonto(ingresos)}.`;
    }
    items.push({ id: 'ingresos', icono: 'cash', titulo: 'Ventas de la semana', texto, destacado });
  }

  const mejorDia = datos.mejorDia;
  const mejorFranja = datos.mejorFranja;
  if (mejorDia || mejorFranja) {
    const destacado = [];
    let texto;
    if (mejorDia && mejorFranja) {
      texto = `Tu mejor día es ${mejorDia}, de ${mejorFranja}.`;
      destacado.push(mejorDia, mejorFranja);
    } else if (mejorDia) {
      texto = `Tu mejor día es ${mejorDia}.`;
      destacado.push(mejorDia);
    } else {
      texto = `Tu franja más pedida es de ${mejorFranja}.`;
      destacado.push(mejorFranja);
    }
    items.push({ id: 'mejorMomento', icono: 'calendar', titulo: 'Cuándo se llena la agenda', texto, destacado });
  }

  const noShow = aNumero(datos.noShow);
  if (noShow !== null) {
    const pct = pctLegible(noShow);
    const total = aNumero(datos.totalTurnosSemana);
    const conTotal = total !== null && total > 0;
    let texto = conTotal
      ? `El ${pct}% de tus ${total} turnos de la semana no vino.`
      : `El ${pct}% de tus turnos de la semana no vino.`;
    const destacado = [`${pct}%`];
    if (conTotal) destacado.push(String(total));

    const item = { id: 'noShow', icono: 'alertCircle', titulo: 'Turnos que no vinieron', texto, destacado };
    if (noShow >= 10) {
      texto += ' Activá la seña para bajarlo.';
      item.texto = texto;
      if (acciones.esConfigurar) {
        item.accion = 'Configurar seña';
        item.href = acciones.esConfigurar;
      }
    }
    items.push(item);
  }

  const enRiesgo = datos.clientesEnRiesgo;
  const cantidadRiesgo = aNumero(enRiesgo?.cantidad);
  if (enRiesgo && cantidadRiesgo !== null && cantidadRiesgo > 0) {
    const meses = aNumero(enRiesgo.mesesSinVolver);
    const periodo = meses === null
      ? 'hace más de un tiempo'
      : meses === 1
        ? 'más de un mes'
        : `más de ${meses} meses`;
    const sujeto = cantidadRiesgo === 1 ? 'clienta o cliente no vuelve' : 'clientas y clientes no vuelven';
    const texto = `${cantidadRiesgo} ${sujeto} hace ${periodo}.`;
    const item = {
      id: 'clientesEnRiesgo',
      icono: 'users',
      titulo: 'Clientes que no vuelven',
      texto,
      destacado: [String(cantidadRiesgo)],
    };
    const href = acciones.esEnviarMensaje || acciones.esVerClientes;
    if (href) {
      item.accion = acciones.esEnviarMensaje ? 'Enviarles un mensaje' : 'Ver clientes';
      item.href = href;
    }
    items.push(item);
  }

  const deuda = aNumero(datos.deudaTotal);
  if (deuda !== null && deuda > 0) {
    const deudores = aNumero(datos.cantidadDeudores);
    const conDeudores = deudores !== null && deudores > 0;
    const texto = conDeudores
      ? `Te deben ${formatearMonto(deuda)} entre ${deudores} ${deudores === 1 ? 'cliente' : 'clientes'}.`
      : `Te deben ${formatearMonto(deuda)} en cuenta corriente.`;
    const item = {
      id: 'deuda',
      icono: 'receipt',
      titulo: 'Cuenta corriente',
      texto,
      destacado: [formatearMonto(deuda)],
    };
    const href = acciones.esVerDeudas || acciones.esVerClientes;
    if (href) {
      item.accion = acciones.esVerDeudas ? 'Ver cuenta corriente' : 'Ver clientes';
      item.href = href;
    }
    items.push(item);
  }

  return items;
}