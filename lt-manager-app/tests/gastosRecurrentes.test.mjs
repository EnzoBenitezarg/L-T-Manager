import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fechaArgentina, proximaAplicacion, recurrentesPendientes } from '../src/lib/gastosRecurrentes.js';

const items = [
  { id: 1, concepto: 'Alquiler', monto: 100, diaMes: 1 },
  { id: 2, concepto: 'Luz', monto: 50, diaMes: 15 },
];

test('el gasto del 15 se carga aunque el del 1 ya se haya cargado', () => {
  const config = { gastosRecurrentes: items, recurrentesAplicados: { mes: '2026-12', ids: [1] } };
  const r = recurrentesPendientes(config, { anio: 2026, mes: 12, dia: 15 });
  assert.deepEqual(r.pendientes.map((i) => i.id), [2]);
  assert.deepEqual(r.marcador, { mes: '2026-12', ids: [1, 2] });
});

test('no repite los ya cargados y arranca de cero al cambiar de mes', () => {
  const config = { gastosRecurrentes: items, recurrentesAplicados: { mes: '2026-12', ids: [1, 2] } };
  assert.equal(recurrentesPendientes(config, { anio: 2026, mes: 12, dia: 31 }).pendientes.length, 0);
  assert.equal(recurrentesPendientes(config, { anio: 2027, mes: 1, dia: 1 }).pendientes.length, 1);
});

test('próxima aplicación pasa al mes siguiente, incluso en diciembre', () => {
  assert.equal(proximaAplicacion(items, { anio: 2026, mes: 12, dia: 10 }), '2026-12-15');
  assert.equal(proximaAplicacion(items, { anio: 2026, mes: 12, dia: 20 }), '2027-01-01');
  assert.equal(proximaAplicacion([], { anio: 2026, mes: 12, dia: 20 }), null);
});

test('la fecha es la de Argentina aunque el servidor esté en UTC', () => {
  assert.deepEqual(fechaArgentina(new Date('2026-12-11T01:30:00Z')), { anio: 2026, mes: 12, dia: 10 });
});
