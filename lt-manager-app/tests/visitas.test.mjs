// Cada cuánto viene un cliente (lib/visitas.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cadaCuantosDias, textoCada } from '../src/lib/visitas.js';

const dia = (n) => new Date(2026, 0, 1 + n, 10);

test('usa la mediana: un parate largo no cambia la costumbre', () => {
  assert.equal(cadaCuantosDias([dia(0), dia(21), dia(42), dia(140), dia(161)]), 21);
});

test('con pocas visitas, o varias el mismo día, no inventa una costumbre', () => {
  assert.equal(cadaCuantosDias([dia(0), dia(20)]), null);
  assert.equal(cadaCuantosDias([dia(0), dia(0), dia(20)]), null);
});

test('lo dice en palabras', () => {
  assert.equal(textoCada(null), null);
  assert.equal(textoCada(7), 'cada semana');
  assert.equal(textoCada(21), 'cada 3 semanas');
  assert.equal(textoCada(31), 'una vez por mes');
  assert.equal(textoCada(62), 'cada 2 meses');
});
