// Portada 3D: qué aparato ve la escena completa y que Milo en cubitos salga entero.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decidirEscena } from '../src/lib/landing/capacidad.js';
import { voxelesMilo, celdasDePath, FORMAS_PORTADA } from '../src/lib/landing/voxelesMilo.js';
import { FORMAS } from '../src/lib/agente/formasPixel.js';

test('compu y celulares buenos ven la escena completa', () => {
  assert.equal(decidirEscena({ memoria: 8, nucleos: 8, red: '4g' }), 'completa');
  // iPhone: Safari no informa memoria ni conexión.
  assert.equal(decidirEscena({ nucleos: 4 }), 'completa');
  assert.equal(decidirEscena({}), 'completa');
});

test('celulares débiles y casos especiales ven la liviana', () => {
  assert.equal(decidirEscena({ memoria: 2, nucleos: 8 }), 'liviana'); // Samsung A02
  assert.equal(decidirEscena({ memoria: 4, nucleos: 2 }), 'liviana');
  assert.equal(decidirEscena({ reducido: true, memoria: 8 }), 'liviana');
  assert.equal(decidirEscena({ webgl: false }), 'liviana');
  assert.equal(decidirEscena({ placa: 'Google SwiftShader' }), 'liviana');
  assert.equal(decidirEscena({ ahorroDatos: true }), 'liviana');
  assert.equal(decidirEscena({ red: '3g', memoria: 8 }), 'liviana');
});

test('celdasDePath lee las tiras de rasterizar', () => {
  assert.deepEqual(celdasDePath('M3 4h2v1h-2zM0 0h1v1h-1z'), [[3, 4], [4, 4], [0, 0]]);
});

test('cada forma de la portada existe y entra en la grilla', () => {
  for (const f of FORMAS_PORTADA) {
    assert.ok(FORMAS[f.forma], f.forma);
    const v = voxelesMilo(f.forma);
    assert.ok(v.length > 300 && v.length < 640, `${f.forma}: ${v.length}`);
    assert.ok(v.every((c) => c.x >= 0 && c.x < 32 && c.y >= 0 && c.y < 32));
    assert.ok(v.every((c) => /^#[0-9a-f]{6}$/.test(c.color)), 'colores fijos de 6 dígitos');
    const ids = new Set(v.map((c) => c.y * 32 + c.x));
    assert.equal(ids.size, v.length, 'sin cubitos repetidos');
  }
});

test('Milo tiene ojos: tinta y blanco en la zona de la cara', () => {
  const v = voxelesMilo('base');
  const en = (x, y) => v.find((c) => c.x === x && c.y === y)?.color;
  assert.equal(en(12, 14), '#1d1a2b');
  assert.equal(en(12, 12), '#ffffff');
});
