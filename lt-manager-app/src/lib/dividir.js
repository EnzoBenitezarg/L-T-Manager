// Pantalla dividida: la pantalla de siempre a la izquierda y otra al costado.
//
//   abrirAlLado('/turnos')   → la abre a la derecha
//   alternarDividida()       → abre la última o cierra
//
// La de la derecha es la misma app en un marco del mismo sitio, así funciona igual.

import { RUTAS_PANEL } from './pantallasPanel.mjs';

export const EVENTO_DIVIDIR = 'bt:dividir';
export const ANCHO_MINIMO = 360; // del panel de la derecha
export const PRINCIPAL_MINIMO = 540; // de lo que queda a la izquierda

export function rutaDividible(href) {
  if (typeof href !== 'string' || !href.startsWith('/') || href.startsWith('//')) return false;
  return RUTAS_PANEL.includes(href.split(/[?#]/)[0].split('/')[1]);
}

// Ancho en píxeles del panel derecho; 0 si en ese espacio no entran los dos.
export function anchoPanel(fraccion, libre) {
  if (!(libre >= ANCHO_MINIMO + PRINCIPAL_MINIMO)) return 0;
  return Math.round(Math.min(libre - PRINCIPAL_MINIMO, Math.max(ANCHO_MINIMO, libre * (fraccion || 0.44))));
}

const emitir = (detail) => {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_DIVIDIR, { detail }));
};

export const abrirAlLado = (href) => emitir({ href });
export const alternarDividida = () => emitir({ alternar: true });
