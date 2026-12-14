// Milo cambia de forma según el rubro: todo rubro tiene una forma dibujada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formaDeRubro, FORMAS_MILO } from '../src/lib/agente/formaMilo.js';
import { RUBROS_INFO } from '../src/lib/rubros.js';

test('el gimnasio es una pesa y la cafetería una taza', () => {
  assert.equal(formaDeRubro('GIMNASIO'), 'pesa');
  assert.equal(formaDeRubro('CAFETERIA'), 'taza');
});

test('un rubro desconocido o vacío deja a Milo con su cuerpo de siempre', () => {
  assert.equal(formaDeRubro('NO_EXISTE'), 'base');
  assert.equal(formaDeRubro(undefined), 'base');
});

test('cada rubro de la app tiene una forma propia', () => {
  const sinForma = RUBROS_INFO.filter((r) => formaDeRubro(r.key) === 'base').map((r) => r.key);
  assert.deepEqual(sinForma, []);
});

test('la lista de formas no tiene repetidos', () => {
  assert.equal(new Set(FORMAS_MILO).size, FORMAS_MILO.length);
});
