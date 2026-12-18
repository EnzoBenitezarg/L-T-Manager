// Dibuja pixel art a partir de figuras simples sobre una grilla de 32x32.
// Puro (lo usan el bichito y los tests): devuelve, por color, el `d` de un <path>.

export const GRILLA = 32;

export const caja = (x, y, w, h, color, radio = 0) => ({ tipo: 'caja', x, y, w, h, color, radio });
export const ovalo = (cx, cy, rx, ry, color) => ({ tipo: 'ovalo', cx, cy, rx, ry, color });
export const poli = (puntos, color) => ({ tipo: 'poli', puntos, color });

function dentro(f, px, py) {
  if (f.tipo === 'ovalo') return ((px - f.cx) / f.rx) ** 2 + ((py - f.cy) / f.ry) ** 2 <= 1;
  if (f.tipo === 'caja') {
    if (px < f.x || px > f.x + f.w || py < f.y || py > f.y + f.h) return false;
    const r = Math.min(f.radio, f.w / 2, f.h / 2);
    const dx = Math.max(f.x + r - px, px - (f.x + f.w - r), 0);
    const dy = Math.max(f.y + r - py, py - (f.y + f.h - r), 0);
    return dx * dx + dy * dy <= r * r;
  }
  let adentro = false;
  for (let i = 0, j = f.puntos.length - 1; i < f.puntos.length; j = i++) {
    const [xi, yi] = f.puntos[i];
    const [xj, yj] = f.puntos[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) adentro = !adentro;
  }
  return adentro;
}

// Tiras horizontales: un solo path por color en vez de cientos de <rect>.
function aPath(celdas) {
  let d = '';
  for (let y = 0; y < GRILLA; y++) {
    for (let x = 0; x < GRILLA; x++) {
      if (!celdas.has(y * GRILLA + x)) continue;
      let n = 1;
      while (x + n < GRILLA && celdas.has(y * GRILLA + x + n)) n++;
      d += `M${x} ${y}h${n}v1h-${n}z`;
      x += n - 1;
    }
  }
  return d;
}

// Las figuras se pintan en orden (la última gana). Después se agregan la luz
// arriba a la izquierda, la sombra abajo a la derecha y el contorno.
export function rasterizar(figuras) {
  const pintura = new Map();
  for (const f of figuras) {
    for (let y = 0; y < GRILLA; y++) {
      for (let x = 0; x < GRILLA; x++) {
        if (dentro(f, x + 0.5, y + 0.5)) pintura.set(y * GRILLA + x, f.color);
      }
    }
  }

  const hay = (x, y) => x >= 0 && x < GRILLA && y >= 0 && y < GRILLA && pintura.has(y * GRILLA + x);
  const colores = new Map();
  const luz = new Set();
  const sombra = new Set();
  const borde = new Set();

  for (const [i, color] of pintura) {
    if (!colores.has(color)) colores.set(color, new Set());
    colores.get(color).add(i);
    const x = i % GRILLA;
    const y = Math.floor(i / GRILLA);
    if (!hay(x, y + 1) || !hay(x + 1, y)) sombra.add(i);
    else if (!hay(x, y - 1) || !hay(x - 1, y)) luz.add(i);
    for (const [ax, ay] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (ax >= 0 && ax < GRILLA && ay >= 0 && ay < GRILLA && !hay(ax, ay)) borde.add(ay * GRILLA + ax);
    }
  }

  return {
    capas: [...colores].map(([color, celdas]) => ({ color, d: aPath(celdas) })),
    luz: aPath(luz),
    sombra: aPath(sombra),
    borde: aPath(borde),
  };
}
