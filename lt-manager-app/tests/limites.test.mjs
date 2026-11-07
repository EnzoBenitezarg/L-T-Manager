import { test } from 'node:test';
import assert from 'node:assert/strict';
import { puedeAgregarMiembro, textoLimiteUsuarios } from '../src/lib/limites.js';

test('Básico permite 2 usuarios', () => {
  assert.equal(puedeAgregarMiembro(1, 2), true);
  assert.equal(puedeAgregarMiembro(2, 2), false);
});

test('Pro permite 5', () => {
  assert.equal(puedeAgregarMiembro(4, 5), true);
  assert.equal(puedeAgregarMiembro(5, 5), false);
});

test('Multi no tiene límite', () => {
  assert.equal(puedeAgregarMiembro(99, Infinity), true);
  assert.equal(puedeAgregarMiembro(1000, Infinity), true);
});

test('sin límite definido no deja agregar', () => {
  assert.equal(puedeAgregarMiembro(0, null), false);
});

test('textoLimiteUsuarios', () => {
  assert.equal(textoLimiteUsuarios(2), '2 usuarios');
  assert.equal(textoLimiteUsuarios(1), '1 usuario');
  assert.equal(textoLimiteUsuarios(Infinity), 'sin límite');
});
