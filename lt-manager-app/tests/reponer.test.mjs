import { test } from 'node:test';
import assert from 'node:assert/strict';
import { itemsSugeridos } from '../src/lib/reponer.js';

test('sugiere solo los que están en el mínimo o debajo', () => {
  const items = itemsSugeridos([
    { id: 1, nombre: 'Shampoo', stock: 2, stockMinimo: 5, precio: 100 },
    { id: 2, nombre: 'Cera', stock: 10, stockMinimo: 5, precio: 50 },
    { id: 3, nombre: 'Aceite', stock: 0, stockMinimo: 8, precio: 200 },
  ]);
  assert.deepEqual(items.map((i) => i.productoId), [3, 1]);
});

test('la cantidad apunta al doble del mínimo', () => {
  const [item] = itemsSugeridos([{ id: 1, nombre: 'X', stock: 2, stockMinimo: 5, precio: 10 }]);
  assert.equal(item.cantidad, 8);
});

test('stock 0 con mínimo 8 pide 16', () => {
  const [item] = itemsSugeridos([{ id: 1, nombre: 'X', stock: 0, stockMinimo: 8, precio: 10 }]);
  assert.equal(item.cantidad, 16);
});

test('ignora productos sin stock mínimo', () => {
  assert.equal(itemsSugeridos([{ id: 1, nombre: 'X', stock: 0, stockMinimo: 0, precio: 10 }]).length, 0);
});

test('ordena por urgencia (stock/mínimo)', () => {
  const items = itemsSugeridos([
    { id: 1, nombre: 'A', stock: 4, stockMinimo: 5, precio: 1 },
    { id: 2, nombre: 'B', stock: 0, stockMinimo: 2, precio: 1 },
  ]);
  assert.equal(items[0].productoId, 2);
});
