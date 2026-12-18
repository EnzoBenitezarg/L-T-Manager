// Los cuerpos de Milo por rubro, en una grilla de 32x32. Todos comparten el
// esqueleto: ojos en y=12..16, boca en y=19, brazos a los costados y pies
// desde y=23. Cada forma dibuja el objeto del oficio para que la cara calce.
//
// detras:  lo que va atrás de brazos y piernas (asas, orejas, vapor).
// cuerpo:  el objeto (incluye gorros y cascos).
// piel:    color del objeto si no es el amarillo de Milo.
// ext:     color de brazos y pies si la piel es muy clara.
import { caja, ovalo, poli, rasterizar } from './pixel.js';

const P = 'currentColor';
const S = 'var(--milo-sombra)';
const A = 'var(--c-accent)';
const BLANCO = '#fff';
const HIERRO = '#4a5850';

const redondo = [caja(7, 6, 18, 18, P, 7)];
const bolsa = [poli([[8, 8], [24, 8], [25, 23], [7, 23]], P), caja(8, 8, 16, 2, S)];
const asa = (color = S) => [caja(12, 4, 8, 6, color, 3)];
// Algo en la oreja: Milo anota.
const birome = [poli([[24, 2], [27, 3], [23, 12], [21, 11]], A)];

export const FORMAS = {
  base: { detras: birome, cuerpo: redondo },
  poste: {
    cuerpo: [
      caja(8, 6, 16, 17, BLANCO, 2),
      poli([[8, 10], [12, 6], [16, 6], [8, 14]], A),
      poli([[18, 6], [22, 6], [24, 8], [24, 12]], '#e0483b'),
      poli([[8, 18], [13, 23], [9, 23], [8, 22]], '#e0483b'),
      poli([[19, 23], [24, 18], [24, 22], [23, 23]], A),
      caja(10, 9, 12, 13, P, 4),
      caja(7, 4, 18, 3, S, 1), caja(14, 2, 4, 3, S, 2), caja(7, 22, 18, 2, S, 1),
    ],
  },
  frasco: { cuerpo: [caja(13, 5, 6, 4, S), caja(11, 2, 10, 4, A, 1), caja(8, 8, 16, 16, P, 5)] },
  maletinMedico: {
    detras: asa(),
    cuerpo: [caja(6, 8, 20, 15, P, 3), caja(21, 17, 2, 6, '#e0483b'), caja(19, 19, 6, 2, '#e0483b')],
  },
  maletin: { detras: asa(), cuerpo: [caja(6, 8, 20, 15, P, 3), caja(6, 20, 20, 1, S), caja(14, 8, 4, 2, A)] },
  diente: {
    piel: '#f4f6f1',
    ext: '#c9d6ce',
    cuerpo: [
      ovalo(12, 11, 5, 6, P), ovalo(20, 11, 5, 6, P), caja(7, 10, 18, 9, P, 3),
      poli([[8, 17], [14, 18], [12, 25], [10, 24]], P),
      poli([[24, 17], [18, 18], [20, 25], [22, 24]], P),
    ],
  },
  capsula: { cuerpo: [caja(8, 4, 16, 21, P, 8), caja(8, 4, 16, 7, A, 7), caja(8, 9, 16, 2, A)] },
  globo: { cuerpo: [poli([[9, 19], [8, 26], [15, 21]], P), caja(6, 5, 20, 17, P, 6)] },
  perro: {
    cuerpo: [
      caja(8, 6, 16, 17, P, 6),
      poli([[11, 6], [6, 7], [4, 16], [7, 18], [10, 11]], S),
      poli([[21, 6], [26, 7], [28, 16], [25, 18], [22, 11]], S),
      caja(15, 16, 2, 2, '#2b2118'),
    ],
  },
  pesa: {
    detras: [caja(10, 2, 12, 10, HIERRO, 5)],
    cuerpo: [ovalo(16, 15, 10, 8.5, P), caja(11, 21, 10, 3, HIERRO, 1)],
  },
  pelota: {
    cuerpo: [
      ovalo(16, 14.5, 9.5, 9.5, P),
      caja(8, 10, 1, 1, BLANCO), caja(9, 11, 1, 8, BLANCO), caja(8, 19, 1, 1, BLANCO),
      caja(23, 10, 1, 1, BLANCO), caja(22, 11, 1, 8, BLANCO), caja(23, 19, 1, 1, BLANCO),
    ],
  },
  pelotaPilates: { piel: '#8fd3b6', cuerpo: [ovalo(16, 14.5, 9.5, 9.5, P), caja(11, 8, 3, 1, BLANCO)] },
  taza: {
    detras: [caja(22, 11, 6, 8, S, 3), caja(12, 2, 1, 3, '#a9b4ae'), caja(16, 1, 1, 4, '#a9b4ae'), caja(20, 2, 1, 3, '#a9b4ae')],
    cuerpo: [poli([[7, 8], [24, 8], [24, 18], [20, 23], [11, 23], [7, 18]], P), caja(7, 7, 17, 3, '#7a4a26')],
  },
  pan: {
    piel: '#efb661',
    cuerpo: [ovalo(16, 13, 9.5, 7.5, P), caja(7, 13, 18, 10, P, 2), caja(11, 7, 1, 3, S), caja(15, 6, 1, 3, S), caja(19, 7, 1, 3, S)],
  },
  chef: {
    cuerpo: [
      caja(8, 9, 16, 15, P, 6),
      ovalo(12, 5, 3, 3, BLANCO), ovalo(20, 5, 3, 3, BLANCO), ovalo(16, 4, 4, 3.5, BLANCO), caja(11, 5, 10, 4, BLANCO),
    ],
  },
  bolsa: { detras: asa(), cuerpo: bolsa },
  bolsaVerde: {
    detras: [ovalo(12, 6, 3, 4, '#3f9a5a'), ovalo(20, 6, 3, 3, '#3f9a5a'), poli([[15, 9], [16, 2], [19, 9]], '#ef8a2c')],
    cuerpo: bolsa,
  },
  remera: {
    cuerpo: [poli([[12, 6], [16, 8], [20, 6], [26, 9], [24, 14], [22, 13], [22, 23], [10, 23], [10, 13], [8, 14], [6, 9]], P)],
  },
  libro: { cuerpo: [caja(9, 7, 16, 17, BLANCO, 1), caja(7, 5, 17, 17, P, 2), caja(7, 5, 3, 17, S, 1), caja(19, 5, 3, 6, A)] },
  tuerca: {
    piel: '#c9d2cc',
    cuerpo: [poli([[6, 15], [11, 7], [21, 7], [26, 15], [21, 23], [11, 23]], P)],
  },
  caja: {
    piel: '#d9a65f',
    cuerpo: [caja(7, 7, 18, 17, P, 1), caja(7, 7, 18, 2, S), caja(14, 7, 4, 4, '#f3dcae')],
  },
  casa: {
    cuerpo: [
      caja(21, 4, 3, 6, S), caja(8, 11, 16, 13, P, 1),
      poli([[16, 2], [28, 12], [25, 13], [16, 7], [7, 13], [4, 12]], A),
      poli([[16, 7], [24, 13], [8, 13]], P),
    ],
  },
  casco: {
    cuerpo: [caja(7, 9, 18, 15, P, 6), ovalo(16, 9, 8, 7, '#f08a24'), caja(6, 8, 20, 3, '#f08a24', 1), caja(15, 2, 2, 5, '#ffc07a')],
  },
  lavarropas: {
    piel: '#eef1ee',
    ext: '#bcc7c0',
    cuerpo: [caja(8, 5, 16, 19, P, 3), caja(8, 8, 16, 1, '#aebbb3'), ovalo(16, 16, 7, 7, '#cfe6f5'), caja(20, 6, 2, 1, A), caja(17, 6, 2, 1, A)],
  },
  balde: {
    detras: [caja(9, 3, 14, 12, '#a9b4ae', 6), ovalo(25, 4, 2, 2, '#bfe0f7'), ovalo(6, 5, 1.5, 1.5, '#bfe0f7')],
    cuerpo: [poli([[8, 9], [24, 9], [22, 23], [10, 23]], P), caja(7, 8, 18, 3, S, 1)],
  },
};

// Extremidades: las posturas de los brazos se intercambian desde el CSS.
export const PARTES = {
  brazoIzq: (c) => [caja(5, 13, 2, 6, c), caja(4, 18, 3, 3, c, 1)],
  brazoDer: (c) => [caja(25, 13, 2, 6, c), caja(25, 18, 3, 3, c, 1)],
  brazoIzqArriba: (c) => [caja(5, 9, 2, 7, c), caja(3, 6, 3, 3, c, 1)],
  brazoDerArriba: (c) => [caja(25, 9, 2, 7, c), caja(26, 6, 3, 3, c, 1)],
  brazoDerSenala: (c) => [caja(24, 15, 6, 2, c), caja(28, 14, 3, 4, c, 1)],
  piernaIzq: (c) => [caja(12, 22, 2, 6, c), caja(10, 27, 4, 2, c)],
  piernaDer: (c) => [caja(18, 22, 2, 6, c), caja(18, 27, 4, 2, c)],
};

const cache = new Map();

export function spriteMilo(nombre) {
  if (cache.has(nombre)) return cache.get(nombre);
  const f = FORMAS[nombre] || FORMAS.base;
  const ext = f.ext || (nombre === 'base' ? P : f.piel || P);
  const sprite = {
    piel: f.piel || null,
    detras: f.detras ? rasterizar(f.detras) : null,
    cuerpo: rasterizar(f.cuerpo),
    partes: Object.fromEntries(Object.entries(PARTES).map(([k, hacer]) => [k, rasterizar(hacer(ext))])),
  };
  cache.set(nombre, sprite);
  return sprite;
}
