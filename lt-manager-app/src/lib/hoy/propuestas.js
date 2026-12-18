// Pantalla Hoy: hasta 3 cosas para resolver, sin gastar IA.
// Puro: recibe los datos ya leídos (ver datos.js) y decide qué mostrar y en qué orden.
//   1. Turnos que ya pasaron y nadie cobró: es plata que se pierde.
//   2. El fiado más viejo (desde DIAS_FIADO_VIEJO días): con el mensaje listo.
//   3. Productos para reponer.
// Cada propuesta lleva una `clave` estable para poder esconderla ("Ahora no").

import { plata, cuantos } from '../agente/textos.js';
import { linkWhatsapp } from '../paginaNegocio.js';

export const MAX_PROPUESTAS = 3;
export const DIAS_FIADO_VIEJO = 7;

const DIA = 86400000;
const inicio = (f) => {
  const d = new Date(f);
  d.setHours(0, 0, 0, 0);
  return d;
};
const diasEntre = (desde, hasta) => Math.round((inicio(hasta) - inicio(desde)) / DIA);
const hora = (f) => new Date(f).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });

/** "hoy 10:30", "ayer 18:00" o "el martes 15:00". */
export function cuando(fecha, ahora = new Date()) {
  const dias = diasEntre(fecha, ahora);
  if (dias === 0) return `hoy ${hora(fecha)}`;
  if (dias === 1) return `ayer ${hora(fecha)}`;
  return `el ${new Date(fecha).toLocaleDateString('es-AR', { weekday: 'long' })} ${hora(fecha)}`;
}

/** Junta las deudas abiertas por cliente: cuánto debe y desde cuándo. Las más viejas primero. */
export function agruparDeudas(deudas = []) {
  const porCliente = new Map();
  for (const d of deudas) {
    const id = d.cliente?.id ?? d.clienteId;
    if (id == null) continue;
    const previo = porCliente.get(id) || {
      clienteId: id,
      nombre: d.cliente?.nombre || 'Cliente',
      telefono: d.cliente?.telefono || null,
      saldo: 0,
      desde: d.creadoEn,
    };
    previo.saldo += Number(d.saldo) || 0;
    if (new Date(d.creadoEn) < new Date(previo.desde)) previo.desde = d.creadoEn;
    porCliente.set(id, previo);
  }
  return [...porCliente.values()].filter((d) => d.saldo > 0).sort((a, b) => new Date(a.desde) - new Date(b.desde));
}

/** El mensaje para recordarle el fiado. Igual de amable que los de Milo. */
export function mensajeFiado(nombre, negocio, saldo) {
  const pila = String(nombre || '').trim().split(/\s+/)[0] || '';
  return `Hola ${pila}, te escribo de ${negocio || 'el local'}. Te recuerdo que quedan ${plata(saldo)} pendientes. Cuando puedas, avísame. Gracias.`;
}

export const necesitaReponer = (p) =>
  (Number(p.stockMinimo) > 0 && Number(p.stock) <= Number(p.stockMinimo)) || Number(p.stock) <= 0;

function propuestaCobro(sinCobrar, ahora, verPlata) {
  if (!sinCobrar.length) return null;
  const ordenados = [...sinCobrar].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  if (ordenados.length === 1) {
    const t = ordenados[0];
    const saldo = Math.max(0, (Number(t.servicio?.precio) || 0) - (Number(t.senia) || 0));
    return {
      clave: `cobrar:${t.id}`,
      tipo: 'cobrar',
      titulo: `${t.cliente?.nombre || 'Un cliente'} no tiene cobrado ${t.servicio?.nombre || 'su turno'}`,
      detalle: `Turno de ${cuando(t.fecha, ahora)}${verPlata && saldo ? `: falta cobrar ${plata(saldo)}` : ''}.`,
      boton: 'Cobrar',
      accion: { tipo: 'cobrar', turno: t },
    };
  }
  const nombres = ordenados.slice(0, 3).map((t) => t.cliente?.nombre).filter(Boolean);
  const resto = ordenados.length - nombres.length;
  return {
    clave: `cobrar:${ordenados.map((t) => t.id).join(',')}`,
    tipo: 'cobrar',
    titulo: `${ordenados.length} turnos ya pasaron y no están cobrados`,
    detalle: `${nombres.join(', ')}${resto > 0 ? ` y ${cuantos(resto, 'más', 'más')}` : ''}.`,
    boton: 'Cobrar',
    accion: { tipo: 'cobrar' },
  };
}

function propuestaFiado(deudas, ahora, verPlata, negocio) {
  // El fiado es plata: quien no la puede ver (un empleado) no recibe esta propuesta.
  if (!verPlata) return null;
  const viejas = agruparDeudas(deudas).filter((d) => diasEntre(d.desde, ahora) >= DIAS_FIADO_VIEJO);
  if (!viejas.length) return null;
  const d = viejas[0];
  const dias = diasEntre(d.desde, ahora);
  const otros = viejas.length - 1;
  const link = d.telefono ? linkWhatsapp(d.telefono, mensajeFiado(d.nombre, negocio, d.saldo)) : '';
  return {
    clave: `fiado:${d.clienteId}`,
    tipo: 'fiado',
    titulo: `${d.nombre} debe ${plata(d.saldo)} hace ${dias} días`,
    detalle: `${link ? 'El mensaje para recordarle ya está escrito.' : 'No tiene teléfono cargado.'}${
      otros > 0 ? ` Hay ${cuantos(otros, 'fiado viejo más', 'fiados viejos más')}.` : ''
    }`,
    boton: link ? 'Abrir WhatsApp' : 'Ver fiado',
    accion: link ? { tipo: 'link', href: link } : { tipo: 'ir', href: '/cobros' },
  };
}

function propuestaStock(productos) {
  const faltan = productos.filter(necesitaReponer).sort((a, b) => Number(a.stock) - Number(b.stock));
  if (!faltan.length) return null;
  if (faltan.length === 1) {
    const p = faltan[0];
    const stock = Number(p.stock);
    return {
      clave: `stock:${p.nombre}`,
      tipo: 'stock',
      titulo: stock <= 0 ? `Se terminó ${p.nombre}` : `${stock === 1 ? 'Queda 1' : `Quedan ${stock}`} de ${p.nombre}`,
      detalle: Number(p.stockMinimo) > 0 ? `El mínimo es ${p.stockMinimo}.` : 'Conviene reponer.',
      boton: 'Ver productos',
      accion: { tipo: 'ir', href: '/productos' },
    };
  }
  return {
    clave: `stock:${faltan.length}`,
    tipo: 'stock',
    titulo: `${faltan.length} productos para reponer`,
    detalle: `${faltan.slice(0, 3).map((p) => p.nombre).join(', ')}${faltan.length > 3 ? ' y más' : ''}.`,
    boton: 'Ver productos',
    accion: { tipo: 'ir', href: '/productos' },
  };
}

/**
 * Arma las propuestas del día.
 * datos: { sinCobrar: turnos pasados sin pago, deudas: deudas abiertas, productos, negocio: nombre }
 */
export function armarPropuestas(datos = {}, { ahora = new Date(), verPlata = true } = {}) {
  const { sinCobrar = [], deudas = [], productos = [], negocio = '' } = datos;
  return [
    propuestaCobro(sinCobrar, ahora, verPlata),
    propuestaFiado(deudas, ahora, verPlata, negocio),
    propuestaStock(productos),
  ]
    .filter(Boolean)
    .slice(0, MAX_PROPUESTAS);
}
