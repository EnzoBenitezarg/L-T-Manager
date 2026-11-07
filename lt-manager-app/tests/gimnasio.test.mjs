import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lugaresDisponibles, puedeInscribir } from '../src/lib/clases.js';
import { cuotasDelMes } from '../src/lib/cuotas.js';
import { periodoDe, calcularVencimiento, estadoDeVencimiento } from '../src/lib/membresia.js';

// ─── clases ───────────────────────────────────────────────────────────────

test('lugaresDisponibles resta los inscriptos', () => {
  assert.equal(lugaresDisponibles({ cupo: 12 }, 5), 7);
  assert.equal(lugaresDisponibles({ cupo: 12 }, 12), 0);
  assert.equal(lugaresDisponibles({ cupo: 12 }, 20), 0);
});

test('puedeInscribir: cupo lleno', () => {
  assert.deepEqual(puedeInscribir({ cupo: 2, activo: true }, 2), { ok: false, motivo: 'SIN_CUPO' });
});

test('puedeInscribir: ya anotado gana sobre el cupo', () => {
  assert.equal(puedeInscribir({ cupo: 2, activo: true }, 2, true).motivo, 'YA_INSCRIPTO');
});

test('puedeInscribir: clase inactiva', () => {
  assert.equal(puedeInscribir({ cupo: 5, activo: false }, 0).motivo, 'CLASE_INACTIVA');
});

test('puedeInscribir: hay lugar', () => {
  assert.deepEqual(puedeInscribir({ cupo: 5, activo: true }, 4), { ok: true, motivo: null });
});

// ─── membresías ───────────────────────────────────────────────────────────

test('periodoDe devuelve YYYY-MM', () => {
  assert.equal(periodoDe(new Date('2026-03-09T10:00:00')), '2026-03');
});

test('calcularVencimiento suma días calendario', () => {
  const vence = calcularVencimiento(new Date('2026-03-01T15:00:00'), 30);
  assert.equal(vence.getFullYear(), 2026);
  assert.equal(vence.getMonth(), 2); // marzo
  assert.equal(vence.getDate(), 31);
});

test('estadoDeVencimiento', () => {
  const hoy = new Date('2026-03-10T12:00:00');
  assert.equal(estadoDeVencimiento(new Date('2026-04-10T00:00:00'), hoy), 'AL_DIA');
  assert.equal(estadoDeVencimiento(new Date('2026-03-12T00:00:00'), hoy), 'POR_VENCER');
  assert.equal(estadoDeVencimiento(new Date('2026-03-09T00:00:00'), hoy), 'VENCIDA');
});

// ─── cuotas ───────────────────────────────────────────────────────────────

test('cuotasDelMes separa cobradas, vencidas y pendientes', () => {
  const hoy = new Date('2026-03-10T12:00:00');
  const membresias = [
    { periodo: '2026-03', pagoId: 1, vence: new Date('2026-03-05') },
    { periodo: '2026-03', pagoId: null, vence: new Date('2026-03-05') },
    { periodo: '2026-03', pagoId: null, vence: new Date('2026-03-25') },
    { periodo: '2026-02', pagoId: null, vence: new Date('2026-02-05') },
  ];
  assert.deepEqual(cuotasDelMes(membresias, '2026-03', hoy), {
    total: 3,
    cobradas: 1,
    vencidas: 1,
    pendientes: 1,
    porcentajeCobrado: 33,
  });
});

test('cuotasDelMes sin cuotas no rompe', () => {
  assert.equal(cuotasDelMes([], '2026-03').total, 0);
  assert.equal(cuotasDelMes([], '2026-03').porcentajeCobrado, 0);
});
