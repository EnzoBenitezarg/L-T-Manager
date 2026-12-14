// Cobro rápido: el panel de cobro se abre desde cualquier pantalla sin salir de ella.
//
//   abrirCobro()              → el panel muestra los turnos por cobrar para elegir
//   abrirCobro({ turno })     → va directo a cobrar ese turno
//   useCobroHecho(fn)         → la pantalla se actualiza cuando se cobra algo
//
// Se comunican con eventos del navegador, así el panel vive una sola vez en el
// layout del panel y cualquier botón lo puede abrir.

import { useEffect, useRef } from 'react';

const EVENTO_ABRIR = 'bt:cobrar';
const EVENTO_HECHO = 'bt:cobro-hecho';

const redondear = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function abrirCobro(opciones = {}) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(EVENTO_ABRIR, { detail: opciones }));
}

export function avisarCobroHecho(detalle = {}) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(EVENTO_HECHO, { detail: detalle }));
}

export function escucharAbrirCobro(fn) {
  const manejar = (e) => fn(e.detail || {});
  window.addEventListener(EVENTO_ABRIR, manejar);
  return () => window.removeEventListener(EVENTO_ABRIR, manejar);
}

export function useCobroHecho(fn) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => {
    const manejar = (e) => ref.current?.(e.detail || {});
    window.addEventListener(EVENTO_HECHO, manejar);
    return () => window.removeEventListener(EVENTO_HECHO, manejar);
  }, []);
}

// Lo que falta pagar de un turno: precio del servicio menos la seña.
export function saldoDelTurno(turno) {
  return Math.max(0, redondear((turno?.servicio?.precio || 0) - (turno?.senia || 0)));
}

// Las cuentas del panel, iguales a las que guarda /api/cobros:
// `lista` es el precio del servicio (monto) y los descuentos se restan aparte.
export function calcularCobro({ lista = 0, descuento = 0, canje = 0, propina = 0, productos = [] } = {}) {
  const listaN = Math.max(0, redondear(lista));
  const descuentoN = Math.min(listaN, Math.max(0, redondear(descuento)));
  const canjeN = Math.min(listaN - descuentoN, Math.max(0, redondear(canje)));
  const servicio = redondear(listaN - descuentoN - canjeN);
  const productosN = redondear(
    productos.reduce((s, p) => s + (Number(p.precio) || 0) * (Number(p.cantidad) || 0), 0)
  );
  const propinaN = Math.max(0, redondear(propina));
  return {
    lista: listaN,
    descuento: descuentoN,
    canje: canjeN,
    servicio,
    productos: productosN,
    propina: propinaN,
    total: redondear(servicio + productosN + propinaN),
  };
}

// Dividir el pago: las partes tienen que sumar lo que paga por el servicio.
export function revisarDivision(partes = [], objetivo = 0) {
  const conMonto = partes.filter((p) => Number(p.monto) > 0);
  const suma = redondear(conMonto.reduce((s, p) => s + Number(p.monto), 0));
  const falta = redondear(objetivo - suma);
  return { suma, falta, ok: conMonto.length >= 2 && falta === 0 };
}

// Orden del selector: primero los de hoy (por hora), después los anteriores (lo más nuevo arriba).
export function ordenarPorCobrar(turnos = [], ahora = new Date()) {
  const hoy = ahora.toDateString();
  const deHoy = [];
  const antes = [];
  for (const t of turnos) {
    (new Date(t.fecha).toDateString() === hoy ? deHoy : antes).push(t);
  }
  deHoy.sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
  antes.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  return { deHoy, antes };
}
