import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  pasosPara,
  pasoInicial,
  pasoSiguiente,
  pasoAnterior,
  esUltimoPaso,
  filtrarRubros,
} from '../src/lib/registroPasos.js';

test('cada tipo tiene sus pasos', () => {
  assert.deepEqual(pasosPara('NEGOCIO'), ['tipo', 'cuenta', 'negocio']);
  assert.deepEqual(pasosPara('EMPLEADO'), ['tipo', 'aviso', 'cuenta']);
  assert.deepEqual(pasosPara('CLIENTE'), ['tipo', 'cuenta']);
  assert.deepEqual(pasosPara(null), ['tipo']);
});

test('con Google no se pide la cuenta otra vez', () => {
  assert.deepEqual(pasosPara('NEGOCIO', { google: true }), ['tipo', 'negocio']);
  assert.deepEqual(pasosPara('CLIENTE', { google: true }), ['tipo', 'confirmar']);
  assert.deepEqual(pasosPara('EMPLEADO', { google: true }), ['tipo', 'aviso', 'confirmar']);
});

test('el link con tipo saltea la pregunta', () => {
  assert.deepEqual(pasoInicial({ tipoLink: 'NEGOCIO' }), { tipo: 'NEGOCIO', paso: 'cuenta' });
  assert.deepEqual(pasoInicial({ tipoLink: 'CLIENTE' }), { tipo: 'CLIENTE', paso: 'cuenta' });
  assert.deepEqual(pasoInicial({ tipoLink: 'EMPLEADO' }), { tipo: 'EMPLEADO', paso: 'aviso' });
});

test('sin tipo o con uno inventado, empieza preguntando', () => {
  assert.deepEqual(pasoInicial({}), { tipo: null, paso: 'tipo' });
  assert.deepEqual(pasoInicial({ tipoLink: 'ADMIN' }), { tipo: null, paso: 'tipo' });
});

test('lo elegido antes de Google solo vale al volver de Google', () => {
  assert.deepEqual(pasoInicial({ tipoGuardado: 'NEGOCIO', google: true }), { tipo: 'NEGOCIO', paso: 'negocio' });
  assert.deepEqual(pasoInicial({ tipoGuardado: 'NEGOCIO' }), { tipo: null, paso: 'tipo' });
});

test('avanzar y volver', () => {
  const pasos = pasosPara('NEGOCIO');
  assert.equal(pasoSiguiente(pasos, 'tipo'), 'cuenta');
  assert.equal(pasoSiguiente(pasos, 'negocio'), null);
  assert.equal(pasoAnterior(pasos, 'cuenta'), 'tipo');
  assert.equal(pasoAnterior(pasos, 'tipo'), null);
  assert.equal(esUltimoPaso(pasos, 'negocio'), true);
  assert.equal(esUltimoPaso(pasos, 'cuenta'), false);
});

test('buscar rubro sin tildes', () => {
  const rubros = [
    { label: 'Peluquería', desc: 'Corte y color' },
    { label: 'Barbería', desc: 'Arreglo de barba' },
    { label: 'Almacén', desc: 'Despensa' },
  ];
  assert.deepEqual(filtrarRubros(rubros, 'peluqueria').map((r) => r.label), ['Peluquería']);
  assert.deepEqual(filtrarRubros(rubros, 'BARBA').map((r) => r.label), ['Barbería']);
  assert.equal(filtrarRubros(rubros, '  ').length, 3);
  assert.equal(filtrarRubros(rubros, 'zzz').length, 0);
});
