import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  duracionTotal,
  encadenar,
  validarSeleccion,
  MAX_SERVICIOS_POR_RESERVA,
} from '../src/lib/reservaMultiple.js';

test('duracionTotal suma los minutos', () => {
  assert.equal(duracionTotal([{ duracion: 30 }, { duracion: 45 }]), 75);
  assert.equal(duracionTotal([]), 0);
});

test('encadenar arma turnos consecutivos', () => {
  const inicio = new Date('2026-05-04T10:00:00');
  const tramos = encadenar(inicio, [
    { id: 1, duracion: 30 },
    { id: 2, duracion: 60 },
  ]);
  assert.equal(tramos.length, 2);
  assert.equal(tramos[0].inicio.toISOString(), inicio.toISOString());
  assert.equal(tramos[0].fin.toISOString(), new Date('2026-05-04T10:30:00').toISOString());
  assert.equal(tramos[1].inicio.toISOString(), new Date('2026-05-04T10:30:00').toISOString());
  assert.equal(tramos[1].fin.toISOString(), new Date('2026-05-04T11:30:00').toISOString());
});

test('encadenar con fecha inválida devuelve vacío', () => {
  assert.deepEqual(encadenar('no-es-fecha', [{ id: 1, duracion: 30 }]), []);
});

test('validarSeleccion rechaza vacío, repetidos y de más', () => {
  assert.equal(validarSeleccion([]).motivo, 'SIN_SERVICIOS');
  assert.equal(
    validarSeleccion([{ id: 1, duracion: 30 }, { id: 1, duracion: 30 }]).motivo,
    'SERVICIO_REPETIDO'
  );
  const muchos = Array.from({ length: MAX_SERVICIOS_POR_RESERVA + 1 }, (_, i) => ({
    id: i + 1,
    duracion: 30,
  }));
  assert.equal(validarSeleccion(muchos).motivo, 'DEMASIADOS_SERVICIOS');
});

test('validarSeleccion acepta una selección correcta', () => {
  assert.deepEqual(validarSeleccion([{ id: 1, duracion: 30 }]), { ok: true, motivo: null });
});
