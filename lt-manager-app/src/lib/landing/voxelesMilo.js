// Milo en vóxeles para la portada. Sale del mismo pixel art que el bichito del
// panel (formasPixel.js): cada pixel de la grilla de 32x32 es un cubito.
// Puro: lo usan la escena 3D y los tests.
import { FORMAS, PARTES } from '../agente/formasPixel.js';
import { GRILLA, rasterizar } from '../agente/pixel.js';

// Los colores del pixel art vienen como variables CSS; en 3D van fijos.
export const COLORES = {
  milo: '#ffd45e',
  sombra: '#cda442', // --milo-sombra: 70% amarillo + 30% marrón
  acento: '#0f5b47',
  borde: '#2b2118',
  blanco: '#ffffff',
  tinta: '#1d1a2b',
  cachete: '#ff9a7e',
};

const VARIABLES = {
  currentColor: COLORES.milo,
  'var(--milo-sombra)': COLORES.sombra,
  'var(--c-accent)': COLORES.acento,
};

// Las formas que muestra la portada, una por segmento de la landing.
export const FORMAS_PORTADA = [
  { id: 'barberia', nombre: 'Barbería', forma: 'poste' },
  { id: 'estetica', nombre: 'Estética', forma: 'frasco' },
  { id: 'gimnasio', nombre: 'Gimnasio', forma: 'pesa' },
  { id: 'comercio', nombre: 'Comercio', forma: 'bolsa' },
];

// Lee los `d` de rasterizar ("M3 4h5v1h-5z...") y devuelve las celdas.
export function celdasDePath(d) {
  const celdas = [];
  const re = /M(\d+) (\d+)h(\d+)/g;
  let m;
  while ((m = re.exec(d))) {
    const x = Number(m[1]);
    const y = Number(m[2]);
    for (let i = 0; i < Number(m[3]); i++) celdas.push([x + i, y]);
  }
  return celdas;
}

// "#fff" -> "#ffffff", para poder mezclar colores canal por canal.
const largo = (hex) => (/^#[0-9a-f]{3}$/i.test(hex) ? `#${[...hex.slice(1)].map((h) => h + h).join('')}` : hex);
const color = (c, piel) => largo(c === 'currentColor' && piel ? piel : VARIABLES[c] || c);

// La cara es igual en todas las formas (ojos, cachetes y sonrisa del bichito).
const CARA = [
  ['M12 11h2v1h-2zM18 11h2v1h-2zM11 12h4v4h-4zM17 12h4v4h-4zM12 16h2v1h-2zM18 16h2v1h-2z', COLORES.blanco],
  ['M12 13h2v3h-2zM18 13h2v3h-2z', COLORES.tinta],
  ['M13 13h1v1h-1zM19 13h1v1h-1z', COLORES.blanco],
  ['M9 17h2v1h-2zM21 17h2v1h-2z', COLORES.cachete],
  ['M13 18h1v1h-1zM14 19h4v1h-4zM18 18h1v1h-1z', COLORES.tinta],
];

// Los `d` de la cara usan v/h relativos además de rectángulos simples: los
// pasamos a celdas recorriendo cada rectángulo "MxYhWvHh-Wz".
function celdasDeRectangulos(d) {
  const celdas = [];
  const re = /M(\d+) (\d+)h(\d+)v(\d+)/g;
  let m;
  while ((m = re.exec(d))) {
    const [x, y, w, h] = m.slice(1).map(Number);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) celdas.push([x + i, y + j]);
  }
  return celdas;
}

const mezclar = (hex, otro, t) => {
  const a = parseInt(hex.slice(1), 16);
  const b = parseInt(otro.slice(1), 16);
  const canal = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return `#${((canal(16) << 16) | (canal(8) << 8) | canal(0)).toString(16).padStart(6, '0')}`;
};

// Devuelve [{ x, y, color }] con x e y en la grilla (y crece hacia abajo).
// Orden de pintura: detrás, piernas, cuerpo, brazos, cara (el último gana).
export function voxelesMilo(nombre = 'base') {
  const f = FORMAS[nombre] || FORMAS.base;
  const piel = f.piel || null;
  const ext = f.ext || (nombre === 'base' ? 'currentColor' : f.piel || 'currentColor');
  const pintura = new Map();
  const pintar = (celdas, c) => {
    for (const [x, y] of celdas) pintura.set(y * GRILLA + x, c);
  };

  const capa = (r) => {
    for (const c of r.capas) pintar(celdasDePath(c.d), color(c.color, piel));
    // Luz arriba a la izquierda y sombra abajo a la derecha, como el sprite.
    for (const [x, y] of celdasDePath(r.luz)) {
      const i = y * GRILLA + x;
      if (pintura.has(i)) pintura.set(i, mezclar(pintura.get(i), '#ffffff', 0.28));
    }
    for (const [x, y] of celdasDePath(r.sombra)) {
      const i = y * GRILLA + x;
      if (pintura.has(i)) pintura.set(i, mezclar(pintura.get(i), '#4a2500', 0.18));
    }
  };

  const partes = ['piernaIzq', 'piernaDer'].map((k) => rasterizar(PARTES[k](ext)));
  const brazos = ['brazoIzq', 'brazoDer'].map((k) => rasterizar(PARTES[k](ext)));
  if (f.detras) capa(rasterizar(f.detras));
  partes.forEach(capa);
  const cuerpo = rasterizar(f.cuerpo);
  capa(cuerpo);
  brazos.forEach(capa);
  for (const [d, c] of CARA) pintar(celdasDeRectangulos(d), c);

  // El contorno oscuro del sprite, para que se lea igual que en el panel.
  const contorno = new Set();
  for (const r of [cuerpo, ...partes, ...brazos]) {
    for (const [x, y] of celdasDePath(r.borde)) contorno.add(y * GRILLA + x);
  }
  for (const i of contorno) if (!pintura.has(i)) pintura.set(i, COLORES.borde);

  return [...pintura].map(([i, c]) => ({ x: i % GRILLA, y: Math.floor(i / GRILLA), color: c }));
}
