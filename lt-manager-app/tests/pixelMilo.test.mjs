import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rasterizar, caja } from '../src/lib/agente/pixel.js';
import { FORMAS, spriteMilo } from '../src/lib/agente/formasPixel.js';
import { FORMAS_MILO } from '../src/lib/agente/formaMilo.js';

test('un cuadrado de 2x2 tiene color y contorno de un pixel', () => {
  const s = rasterizar([caja(4, 4, 2, 2, 'red')]);
  assert.equal(s.capas[0].d, 'M4 4h2v1h-2zM4 5h2v1h-2z');
  assert.equal(s.borde, 'M4 3h2v1h-2zM3 4h1v1h-1zM6 4h1v1h-1zM3 5h1v1h-1zM6 5h1v1h-1zM4 6h2v1h-2z');
});

test('cada forma de Milo tiene su dibujo y ninguna se sale de la grilla', () => {
  for (const nombre of FORMAS_MILO) {
    assert.ok(FORMAS[nombre], `falta ${nombre}`);
    const d = spriteMilo(nombre).cuerpo.borde;
    assert.ok(d.length > 0, `${nombre} vacío`);
    for (const [, x, y] of d.matchAll(/M(\d+) (\d+)/g)) assert.ok(x < 32 && y < 32, nombre);
  }
});
