import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularCobro, revisarDivision, saldoDelTurno, ordenarPorCobrar } from '../src/lib/cobroRapido.js';

test('saldo del turno descuenta la seña y nunca es negativo', () => {
  assert.equal(saldoDelTurno({ servicio: { precio: 5000 }, senia: 1500 }), 3500);
  assert.equal(saldoDelTurno({ servicio: { precio: 1000 }, senia: 3000 }), 0);
  assert.equal(saldoDelTurno(null), 0);
});

test('el total suma servicio con descuentos, productos y propina', () => {
  const r = calcularCobro({
    lista: 5000,
    descuento: 500,
    canje: 250,
    propina: 300,
    productos: [{ precio: 1200, cantidad: 2 }],
  });
  assert.equal(r.servicio, 4250);
  assert.equal(r.productos, 2400);
  assert.equal(r.total, 6950);
});

test('los descuentos no pueden pasar el precio', () => {
  const r = calcularCobro({ lista: 1000, descuento: 800, canje: 900 });
  assert.equal(r.descuento, 800);
  assert.equal(r.canje, 200);
  assert.equal(r.servicio, 0);
});

test('dividir el pago pide dos partes que sumen justo', () => {
  assert.equal(revisarDivision([{ monto: 3000 }], 3000).ok, false);
  assert.deepEqual(revisarDivision([{ monto: 2000 }, { monto: 500 }], 3000), { suma: 2500, falta: 500, ok: false });
  assert.equal(revisarDivision([{ monto: 1500.5 }, { monto: 1499.5 }], 3000).ok, true);
});

test('por cobrar: hoy primero por hora, después lo anterior más nuevo arriba', () => {
  const ahora = new Date(2026, 11, 13, 15, 0);
  const t = (id, d, h) => ({ id, fecha: new Date(2026, 11, d, h, 0).toISOString() });
  const { deHoy, antes } = ordenarPorCobrar([t(1, 11, 10), t(2, 13, 18), t(3, 13, 9), t(4, 12, 10)], ahora);
  assert.deepEqual(deHoy.map((x) => x.id), [3, 2]);
  assert.deepEqual(antes.map((x) => x.id), [4, 1]);
});
