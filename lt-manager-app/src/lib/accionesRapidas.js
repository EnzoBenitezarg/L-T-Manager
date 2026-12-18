// Atajos del panel: lo que se puede hacer desde cualquier pantalla.
//
//   abrirTurno({ cliente, fecha, servicioId })  → abre "Nuevo turno" encima de lo que haya
//   hacerAccion(accion, router)                 → corre una acción de armarMenu().acciones
//   useParametro('nuevo', fn)                   → la pantalla reacciona a ?nuevo=1 y limpia la URL
//   tocarMilo() / useMiloBarra()                → el botón de Milo en la barra

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useSearchParams } from 'next/navigation';
import { abrirCobro } from './cobroRapido';

const EVENTO_TURNO = 'bt:turno';
const EVENTO_TURNO_HECHO = 'bt:turno-hecho';
const EVENTO_CAJA = 'bt:caja';
const EVENTO_MILO = 'bt:milo';
const EVENTO_NUEVO = 'bt:nuevo';
const EVENTO_ATAJOS = 'bt:atajos';
const EVENTO_GUIA = 'bt:guia';

const avisar = (nombre, detail) => {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(nombre, { detail }));
};

function escuchar(nombre, fn) {
  const manejar = (e) => fn(e.detail || {});
  window.addEventListener(nombre, manejar);
  return () => window.removeEventListener(nombre, manejar);
}

export const abrirTurno = (opciones = {}) => avisar(EVENTO_TURNO, opciones);
export const escucharAbrirTurno = (fn) => escuchar(EVENTO_TURNO, fn);
export const avisarTurnoHecho = (detalle = {}) => avisar(EVENTO_TURNO_HECHO, detalle);

export function useTurnoHecho(fn) {
  const ref = useRef(fn);
  useEffect(() => { ref.current = fn; });
  useEffect(() => escuchar(EVENTO_TURNO_HECHO, (d) => ref.current?.(d)), []);
}

// Entró o salió plata sin pasar por el panel de cobro (una venta, un gasto, un abono).
export const avisarCaja = () => avisar(EVENTO_CAJA);

export function useCajaCambio(fn) {
  const ref = useRef(fn);
  useEffect(() => { ref.current = fn; });
  useEffect(() => escuchar(EVENTO_CAJA, () => ref.current?.()), []);
}

export function hacerAccion(accion, router) {
  if (accion.abre === 'cobro') abrirCobro();
  else if (accion.abre === 'turno') abrirTurno();
  else router.push(accion.href);
}

export function useParametro(nombre, fn) {
  const valor = useSearchParams().get(nombre);
  const ref = useRef(fn);
  useEffect(() => { ref.current = fn; });
  useEffect(() => {
    if (valor === null) return;
    ref.current(valor);
    // Se limpia solo este parámetro: los demás (la pestaña abierta) quedan.
    const url = new URL(window.location.href);
    url.searchParams.delete(nombre);
    window.history.replaceState(null, '', url.pathname + url.search);
  }, [valor, nombre]);
}

// Los atajos de teclado abren cosas que viven en el menú y en Milo.
export const abrirNuevo = () => avisar(EVENTO_NUEVO);
export const escucharNuevo = (fn) => escuchar(EVENTO_NUEVO, fn);
export const abrirAtajos = () => avisar(EVENTO_ATAJOS);
export const escucharAtajos = (fn) => escuchar(EVENTO_ATAJOS, fn);
export const pedirGuia = (id) => avisar(EVENTO_GUIA, { id });
export const escucharGuia = (fn) => escuchar(EVENTO_GUIA, (d) => fn(d.id));

// ─── Milo en la barra ───────────────────────────────────────────────────
// El menú y Milo viven en árboles distintos: comparten este estado chiquito.
const SIN_MILO = { abierto: false, avisos: 0 };
let milo = SIN_MILO;
const oyentes = new Set();

export function publicarMilo(estado) {
  if (estado.abierto === milo.abierto && estado.avisos === milo.avisos) return;
  milo = estado;
  oyentes.forEach((fn) => fn());
}

const suscribir = (fn) => {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
};

export const useMiloBarra = () => useSyncExternalStore(suscribir, () => milo, () => SIN_MILO);
export const tocarMilo = () => avisar(EVENTO_MILO);
export const escucharMilo = (fn) => escuchar(EVENTO_MILO, fn);
