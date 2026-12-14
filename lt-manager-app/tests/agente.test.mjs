// Tests de la lógica pura del agente: validación de pasos y router local.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validarPasos,
  validarAcciones,
  dicePreparado,
  extraerJson,
  rescatarDecir,
  MAX_PASOS,
  MAX_ACCIONES,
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

test('validarPasos ignora el viejo paso de carga: cargar se hace con acciones', () => {
  const pasos = validarPasos([{ tipo: 'crear', entidad: 'cliente', items: [{ nombre: 'Ana' }] }], ids);
  assert.deepEqual(pasos, []);
});

test('validarAcciones descarta lo que no tiene forma de acción', () => {
  assert.deepEqual(validarAcciones('nada'), []);
  assert.deepEqual(validarAcciones([null, {}, { tool: 'x' }, { tool: 'x', args: [] }]), []);
  assert.deepEqual(validarAcciones([{ tool: 'crear_gasto', args: { monto: 1 }, extra: 1 }]), [
    { tool: 'crear_gasto', args: { monto: 1 } },
  ]);
});

test('dicePreparado distingue una promesa de una explicación', () => {
  assert.equal(dicePreparado('Preparé el gasto de luz.'), true);
  assert.equal(dicePreparado('Prepare el gasto de luz.'), true);
  assert.equal(dicePreparado('Para preparar un pedido, ve a Compras.'), false);
  assert.equal(dicePreparado('Preparé'), true);
});

test('validarAcciones tiene tope', () => {
  const muchas = Array.from({ length: 50 }, () => ({ tool: 'crear_cliente', args: {} }));
  assert.equal(validarAcciones(muchas).length, MAX_ACCIONES);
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

test('router: un pedido de carga no se confunde con navegar', () => {
  const destinos = [
    { href: '/clientes', texto: 'Clientes', id: 'nav/clientes' },
    { href: '/turnos', texto: 'Turnos', id: 'nav/turnos' },
  ];
  assert.equal(elegirDestino('Cargá 5 clientes', destinos), null);
  assert.equal(elegirDestino('anotame un turno para Ana', destinos), null);
  assert.equal(elegirDestino('Andá a clientes', destinos)?.id, 'nav/clientes');
  assert.equal(elegirDestino('agenda', destinos)?.id, 'nav/turnos');
});

test('rescatarDecir recupera la frase de un JSON cortado', () => {
  assert.equal(rescatarDecir('{"decir":"Voy a Cobros.","pasos":[{"tipo":"ir"'), 'Voy a Cobros.');
  assert.equal(rescatarDecir('{"decir":"Voy a Cob'), 'Voy a Cob');
  assert.equal(rescatarDecir('hola'), null);
});
