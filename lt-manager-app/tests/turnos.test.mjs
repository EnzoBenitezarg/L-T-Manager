// Tests del helper de expiración de señas promesa (Fase 2, Task 3c).
// Correr con: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MINUTOS_SENA_PROMESA,
  corteSeniasPendientes,
  whereSeniasExpiradas,
} from '../src/lib/turnosExpiracion.js';

test('MINUTOS_SENA_PROMESA es 60 (promesa por transferencia, no pago online)', () => {
  assert.equal(MINUTOS_SENA_PROMESA, 60);
});

test('corteSeniasPendientes: resta los minutos indicados desde ahora', () => {
  const ahora = new Date('2026-10-16T12:00:00Z');
  const corte = corteSeniasPendientes({ ahora, minutos: 60 });
  assert.equal(corte.toISOString(), '2026-10-16T11:00:00.000Z');
});

test('corteSeniasPendientes: usa el default de la constante', () => {
  const ahora = new Date('2026-10-16T12:00:00Z');
  const corte = corteSeniasPendientes({ ahora });
  assert.equal(corte.getTime(), ahora.getTime() - MINUTOS_SENA_PROMESA * 60000);
});

test('whereSeniasExpiradas: solo WEB + PENDIENTE + seña>0 + sin confirmar + creado antes del corte', () => {
  const ahora = new Date('2026-10-16T12:00:00Z');
  const where = whereSeniasExpiradas({ ahora, minutos: 30 });
  assert.equal(where.estado, 'PENDIENTE');
  assert.equal(where.origen, 'WEB');
  assert.equal(where.confirmado, false);
  assert.deepEqual(where.senia, { gt: 0 });
  assert.deepEqual(where.creadoEn, { lt: new Date('2026-10-16T11:30:00Z') });
});

test('whereSeniasExpiradas: por defecto corta a los MINUTOS_SENA_PROMESA', () => {
  const ahora = new Date('2026-10-16T12:00:00Z');
  const where = whereSeniasExpiradas({ ahora });
  assert.equal(where.creadoEn.lt.getTime(), ahora.getTime() - MINUTOS_SENA_PROMESA * 60000);
});
