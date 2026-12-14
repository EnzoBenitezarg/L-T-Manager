import { test } from 'node:test';
import assert from 'node:assert/strict';
import { netoPago, totalPago, totalItem, totalVenta } from '../src/lib/ingresos.js';

test('un cobro resta el descuento y suma la propina', () => {
  const pago = { monto: 1000, descuento: 200, propina: 50 };
  assert.equal(netoPago(pago), 800);
  assert.equal(totalPago(pago), 850);
});

test('un descuento mayor al monto no da plata negativa', () => {
  assert.equal(netoPago({ monto: 100, descuento: 300 }), 0);
});

test('el descuento de un ítem de venta es porcentual', () => {
  assert.equal(totalItem({ cantidad: 2, precio: 500, descuento: 10 }), 900);
  assert.equal(totalVenta({ items: [{ cantidad: 1, precio: 100 }, { cantidad: 1, precio: 100, descuento: 100 }] }), 100);
});

test('los datos vacíos valen cero', () => {
  assert.equal(totalPago(null), 0);
  assert.equal(totalVenta({}), 0);
});

test('efectivoEnCajon: solo cuenta billetes', async () => {
  const { efectivoEnCajon } = await import('../src/lib/ingresos.js');
  const total = efectivoEnCajon({
    apertura: 1000,
    pagos: [{ monto: 5000, metodo: 'EFECTIVO' }, { monto: 9000, metodo: 'TRANSFERENCIA' }, { monto: 900, metodo: 'MIXTO', desglose: '[{"metodo":"EFECTIVO","monto":400},{"metodo":"TARJETA","monto":500}]' }],
    ventas: [],
    abonos: [{ monto: 700, metodo: 'TARJETA' }, { monto: 300 }],
    gastos: [{ monto: 800 }],
  });
  assert.equal(total, 5900);
});
