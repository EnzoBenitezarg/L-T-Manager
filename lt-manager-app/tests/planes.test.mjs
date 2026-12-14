// Tests de la lógica de trial (Fase 1, Task 1 del plan de funnel).
// Correr con: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DIAS_TRIAL,
  PLANES,
  puedeIniciarTrial,
  diasRestantesTrial,
  datosAltaTrial,
  limiteUsuarios,
  limiteConsultasIA,
  planPermiteReservas,
  planPaginaCompleta,
  maxFotosPagina,
  trabajaParaOtro,
  debeElegirPlan,
} from '../src/lib/planes.js';

const base = { plan: 'STARTER', planConfirmado: false, planTrial: false, planVence: null };

test('DIAS_TRIAL es 14', () => {
  assert.equal(DIAS_TRIAL, 14);
});

test('puedeIniciarTrial: cuenta nueva sin plan ni vencimiento puede empezar', () => {
  assert.equal(puedeIniciarTrial(base), true);
});

test('puedeIniciarTrial: quien ya usó un trial no puede repetir', () => {
  assert.equal(puedeIniciarTrial({ ...base, planTrial: true, plan: 'TRIAL' }), false);
});

test('puedeIniciarTrial: quien tiene plan confirmado no puede', () => {
  assert.equal(puedeIniciarTrial({ ...base, planConfirmado: true }), false);
});

test('puedeIniciarTrial: quien tiene planVence (pago o trial vencido) no puede', () => {
  assert.equal(puedeIniciarTrial({ ...base, planVence: new Date() }), false);
});

test('puedeIniciarTrial: sin usuario no puede', () => {
  assert.equal(puedeIniciarTrial(null), false);
  assert.equal(puedeIniciarTrial(undefined), false);
});

test('diasRestantesTrial: devuelve días redondeados hacia arriba para trial vigente', () => {
  const en7dias = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const usuario = { plan: 'TRIAL', planTrial: true, planVence: en7dias };
  assert.equal(diasRestantesTrial(usuario), 7);

  const en2dias3hs = new Date(Date.now() + (2 * 24 + 3) * 60 * 60 * 1000);
  assert.equal(diasRestantesTrial({ ...usuario, planVence: en2dias3hs }), 3);
});

test('diasRestantesTrial: vencido devuelve 0', () => {
  const ayer = new Date(Date.now() - 24 * 60 * 60 * 1000);
  assert.equal(diasRestantesTrial({ plan: 'TRIAL', planVence: ayer }), 0);
});

test('diasRestantesTrial: sin trial vigente devuelve null', () => {
  assert.equal(diasRestantesTrial(base), null);
  assert.equal(diasRestantesTrial({ ...base, planVence: null }), null);
});

test('datosAltaTrial: patch con TRIAL confirmado por DIAS_TRIAL días', () => {
  const antes = Date.now();
  const datos = datosAltaTrial();
  assert.equal(datos.plan, 'TRIAL');
  assert.equal(datos.planTrial, true);
  assert.equal(datos.planConfirmado, true);
  const esperadoMax = antes + DIAS_TRIAL * 24 * 60 * 60 * 1000 + 5000;
  assert.ok(datos.planVence instanceof Date);
  assert.ok(datos.planVence.getTime() > antes);
  assert.ok(datos.planVence.getTime() <= esperadoMax);
});

// ---------------------------------------------------------------- grilla (T5)

test('la grilla de planes coincide con el deck', () => {
  assert.deepEqual(PLANES.map((p) => p.precioNumero), [24000, 49000, 79000]);
  assert.deepEqual(PLANES.map((p) => p.nombre), ['Básico', 'Pyme', 'Empresa']);
  assert.deepEqual(PLANES.map((p) => p.negocios), [1, 3, 10]);
  assert.deepEqual(PLANES.map((p) => p.usuarios), [2, 5, null]);
  assert.deepEqual(PLANES.map((p) => p.consultasIA), [500, 2000, 8000]);
  assert.deepEqual(PLANES.map((p) => p.reservasOnline), [true, true, true]);
});

test('limiteUsuarios: null significa sin límite', () => {
  assert.equal(limiteUsuarios('STARTER'), 2);
  assert.equal(limiteUsuarios('PYME'), 5);
  assert.equal(limiteUsuarios('EMPRESA'), Infinity);
  assert.equal(limiteUsuarios('NO_EXISTE'), 2);
});

test('limiteConsultasIA', () => {
  assert.equal(limiteConsultasIA('STARTER'), 500);
  assert.equal(limiteConsultasIA('PYME'), 2000);
  assert.equal(limiteConsultasIA('EMPRESA'), 8000);
});

test('planPermiteReservas: todos los planes (Básico con página simple)', () => {
  assert.equal(planPermiteReservas('STARTER'), true);
  assert.equal(planPermiteReservas('PYME'), true);
  assert.equal(planPermiteReservas('EMPRESA'), true);
  assert.equal(planPermiteReservas('TRIAL'), true);
  assert.equal(planPermiteReservas(undefined), false);
});

test('quien solo trabaja en un negocio ajeno no tiene que elegir plan', () => {
  const empleado = { tipo: 'NEGOCIO', planConfirmado: false, negocios: [], miembros: [{ activo: true }] };
  assert.equal(trabajaParaOtro(empleado), true);
  assert.equal(debeElegirPlan(empleado), false);
});

test('un dueño sin plan sí tiene que elegirlo, aunque además trabaje en otro lado', () => {
  const duenio = { tipo: 'NEGOCIO', planConfirmado: false, negocios: [{ id: 1 }], miembros: [{ activo: true }] };
  assert.equal(debeElegirPlan(duenio), true);
});

test('un empleado desactivado deja de contar como empleado', () => {
  const ex = { tipo: 'NEGOCIO', planConfirmado: false, negocios: [], miembros: [{ activo: false }] };
  assert.equal(trabajaParaOtro(ex), false);
});

test('página simple en Básico, completa desde Pyme y en la prueba', () => {
  assert.equal(planPaginaCompleta('STARTER'), false);
  assert.equal(planPaginaCompleta('PYME'), true);
  assert.equal(planPaginaCompleta('EMPRESA'), true);
  assert.equal(planPaginaCompleta('TRIAL'), true);
  assert.equal(maxFotosPagina('STARTER', 12), 3);
  assert.equal(maxFotosPagina('PYME', 12), 12);
});
