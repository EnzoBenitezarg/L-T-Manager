// Demo viva: cuántos días hay que correr las fechas para que la demo termine hoy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diasDeAtraso } from '../src/lib/demo.js';

test('cuenta días de calendario, no horas', () => {
  // Último cobro anoche a las 20, ahora son las 9: es 1 día, no 0.
  assert.equal(diasDeAtraso(new Date(2026, 11, 10, 20), new Date(2026, 11, 11, 9)), 1);
  assert.equal(diasDeAtraso(new Date(2026, 10, 7, 18), new Date(2026, 11, 12, 10)), 35);
});

test('al día o sin cobros: no se mueve nada', () => {
  assert.equal(diasDeAtraso(new Date(2026, 11, 12, 8), new Date(2026, 11, 12, 22)), 0);
  assert.equal(diasDeAtraso(null), 0);
  // Un cobro con fecha futura tampoco hace correr hacia atrás.
  assert.equal(diasDeAtraso(new Date(2026, 11, 20), new Date(2026, 11, 12)), 0);
});
