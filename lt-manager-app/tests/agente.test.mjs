// Tests de la lógica pura del agente: validación de pasos y router local.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validarPasos,
  sanitizarItems,
  extraerJson,
  MAX_PASOS,
} from '../src/lib/agente/pasos.js';
import { elegirDestino, esPregunta } from '../src/lib/agente/router.js';

const ids = new Set(['nav/turnos', 'nav/cobros', 'auto:nuevo-cliente']);

test('validarPasos descarta un señuelo que no existe en la pantalla', () => {
  const pasos = validarPasos([{ tipo: 'ir', senuelo: 'nav/inventado' }], ids);
  assert.deepEqual(pasos, []);
});

test('validarPasos deja pasar un señuelo válido con su explicación', () => {
  const pasos = validarPasos([{ tipo: 'resaltar', senuelo: 'auto:nuevo-cliente', decir: 'Este abre el alta.' }], ids);
  assert.equal(pasos.length, 1);
  assert.equal(pasos[0].decir, 'Este abre el alta.');
});

test('validarPasos recorta a ocho pasos', () => {
  const muchos = Array.from({ length: 20 }, () => ({ tipo: 'ir', senuelo: 'nav/turnos' }));
  assert.equal(validarPasos(muchos, ids).length, MAX_PASOS);
});

test('validarPasos acota la espera a tres segundos', () => {
  const pasos = validarPasos([{ tipo: 'esperar', ms: 99999 }], ids);
  assert.equal(pasos[0].ms, 3000);
});

test('validarPasos descarta un lote sin datos mínimos', () => {
  const pasos = validarPasos([{ tipo: 'crear', entidad: 'cliente', items: [{ nombre: 'A' }] }], ids);
  assert.deepEqual(pasos, []);
});

test('validarPasos acepta un lote válido de productos', () => {
  const pasos = validarPasos(
    [{ tipo: 'crear', entidad: 'producto', items: [{ nombre: 'Shampoo', precio: 100 }] }],
    ids
  );
  assert.equal(pasos.length, 1);
  assert.equal(pasos[0].items[0].precio, 100);
});

test('sanitizarItems: cliente exige nombre de dos letras', () => {
  assert.equal(sanitizarItems('cliente', [{ nombre: 'A' }]).length, 0);
  assert.equal(sanitizarItems('cliente', [{ nombre: 'Ana' }]).length, 1);
});

test('sanitizarItems: gasto exige monto positivo', () => {
  assert.equal(sanitizarItems('gasto', [{ concepto: 'Luz', monto: 0 }]).length, 0);
  assert.equal(sanitizarItems('gasto', [{ concepto: 'Luz', monto: 500 }]).length, 1);
});

test('sanitizarItems: turno exige fecha completa', () => {
  const malo = sanitizarItems('turno', [{ cliente: 'Ana', servicio: 'Corte', fecha: '2026' }]);
  assert.equal(malo.length, 0);
  const bueno = sanitizarItems('turno', [
    { cliente: 'Ana', servicio: 'Corte', fecha: '2026-11-08', hora: '10:30' },
  ]);
  assert.equal(bueno.length, 1);
});

test('sanitizarItems recorta a treinta items', () => {
  const muchos = Array.from({ length: 50 }, (_, i) => ({ nombre: `Cliente ${i}` }));
  assert.equal(sanitizarItems('cliente', muchos).length, 30);
});

test('extraerJson tolera texto alrededor del objeto', () => {
  const crudo = 'Claro:\n{"decir":"hola","pasos":[]}\nlisto';
  assert.deepEqual(extraerJson(crudo), { decir: 'hola', pasos: [] });
  assert.equal(extraerJson('sin json'), null);
});

const destinos = [
  { id: 'nav/turnos', href: '/turnos', texto: 'Turnos' },
  { id: 'nav/cobros', href: '/cobros', texto: 'Cobros' },
  { id: 'nav/panorama', href: '/panorama', texto: 'Números' },
  { id: 'nav/clientes', href: '/clientes', texto: 'Clientes' },
];

test('router: una pregunta nunca navega', () => {
  assert.equal(esPregunta('cómo cargo clientes'), true);
  assert.equal(elegirDestino('cómo cargo clientes', destinos), null);
  assert.equal(elegirDestino('qué es un fiado', destinos), null);
});

test('router: una orden navega', () => {
  assert.equal(elegirDestino('andá a cobros', destinos)?.href, '/cobros');
  assert.equal(elegirDestino('abrí turnos', destinos)?.href, '/turnos');
});

test('router entiende sinónimos del mostrador', () => {
  assert.equal(elegirDestino('llevame a la agenda', destinos)?.href, '/turnos');
  assert.equal(elegirDestino('mostrame los numeros', destinos)?.href, '/panorama');
  assert.equal(elegirDestino('quiero ver la gente', destinos)?.href, '/clientes');
});

test('router tolera un error de tipeo corto', () => {
  assert.equal(elegirDestino('cobross', destinos)?.href, '/cobros');
});

test('router devuelve null si no hay coincidencia', () => {
  assert.equal(elegirDestino('quiero un café', destinos), null);
});
