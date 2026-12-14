// Pantalla Hoy: qué propone, en qué orden y qué esconde a quien no ve plata.
import test from 'node:test';
import assert from 'node:assert/strict';
import { armarPropuestas, agruparDeudas, mensajeFiado, cuando, MAX_PROPUESTAS } from '../src/lib/hoy/propuestas.js';

// Lunes 14 de diciembre de 2026, 16:00.
const AHORA = new Date(2026, 11, 14, 16, 0);
const hace = (dias, h = 10) => {
  const d = new Date(AHORA);
  d.setDate(d.getDate() - dias);
  d.setHours(h, 30, 0, 0);
  return d;
};

const turno = (id, nombre, dias = 0) => ({
  id,
  fecha: hace(dias),
  senia: 1000,
  cliente: { id: id * 10, nombre },
  servicio: { id: 1, nombre: 'Corte', precio: 9000 },
});
const deuda = (clienteId, nombre, saldo, dias, telefono = '1155556666') => ({
  saldo,
  creadoEn: hace(dias),
  cliente: { id: clienteId, nombre, telefono },
});

test('sin pendientes no propone nada', () => {
  assert.deepEqual(armarPropuestas({}, { ahora: AHORA }), []);
});

test('ordena: cobrar, fiado viejo, reponer; y nunca más de 3', () => {
  const r = armarPropuestas(
    {
      sinCobrar: [turno(1, 'Juan Pérez')],
      deudas: [deuda(5, 'Marcos Gil', 18700, 12)],
      productos: [{ nombre: 'Shampoo', stock: 1, stockMinimo: 3 }],
      negocio: 'Barbería Demo',
    },
    { ahora: AHORA },
  );
  assert.equal(r.length, MAX_PROPUESTAS);
  assert.deepEqual(r.map((p) => p.tipo), ['cobrar', 'fiado', 'stock']);
  assert.equal(r[0].titulo, 'Juan Pérez no tiene cobrado Corte');
  assert.equal(r[0].detalle, 'Turno de hoy 10:30: falta cobrar $8.000.');
  assert.equal(r[0].accion.turno.id, 1);
  assert.equal(r[1].titulo, 'Marcos Gil debe $18.700 hace 12 días');
  assert.match(r[1].accion.href, /^https:\/\/wa\.me\/\d+\?text=Hola%20Marcos/);
  assert.equal(r[2].titulo, 'Queda 1 de Shampoo');
});

test('varios turnos sin cobrar se juntan en una sola propuesta', () => {
  const r = armarPropuestas(
    { sinCobrar: [turno(1, 'Ana', 1), turno(2, 'Beto'), turno(3, 'Caro'), turno(4, 'Dani', 2)] },
    { ahora: AHORA },
  );
  assert.equal(r.length, 1);
  assert.equal(r[0].titulo, '4 turnos ya pasaron y no están cobrados');
  assert.equal(r[0].detalle, 'Beto, Caro, Ana y 1 más.');
  assert.equal(r[0].accion.turno, undefined);
});

test('el fiado reciente no molesta; el más viejo va primero', () => {
  assert.deepEqual(armarPropuestas({ deudas: [deuda(5, 'Marcos', 5000, 3)] }, { ahora: AHORA }), []);
  const r = armarPropuestas(
    { deudas: [deuda(5, 'Marcos', 5000, 9), deuda(6, 'Luz', 3000, 20), deuda(6, 'Luz', 2000, 8)] },
    { ahora: AHORA },
  );
  assert.equal(r[0].titulo, 'Luz debe $5.000 hace 20 días');
  assert.equal(r[0].detalle, 'El mensaje para recordarle ya está escrito. Hay 1 fiado viejo más.');
});

test('fiado sin teléfono lleva a Cobros en vez de WhatsApp', () => {
  const [p] = armarPropuestas({ deudas: [deuda(5, 'Marcos', 5000, 9, null)] }, { ahora: AHORA });
  assert.equal(p.boton, 'Ver fiado');
  assert.deepEqual(p.accion, { tipo: 'ir', href: '/cobros' });
});

test('a quien no ve plata no le muestra montos ni fiado', () => {
  const r = armarPropuestas(
    { sinCobrar: [turno(1, 'Juan Pérez')], deudas: [deuda(5, 'Marcos', 5000, 30)] },
    { ahora: AHORA, verPlata: false },
  );
  assert.equal(r.length, 1);
  assert.equal(r[0].detalle, 'Turno de hoy 10:30.');
});

test('agrupa deudas por cliente y arma el mensaje con el nombre de pila', () => {
  const g = agruparDeudas([deuda(1, 'Ana Ruiz', 1000, 3), deuda(1, 'Ana Ruiz', 500, 10), deuda(2, 'Bo', 0, 40)]);
  assert.equal(g.length, 1);
  assert.equal(g[0].saldo, 1500);
  assert.equal(mensajeFiado('Ana Ruiz', 'Barbería Demo', 1500).startsWith('Hola Ana, te escribo de Barbería Demo.'), true);
  assert.equal(cuando(hace(1, 18), AHORA), 'ayer 18:30');
});

test('stock: se terminó, varios para reponer', () => {
  const [uno] = armarPropuestas({ productos: [{ nombre: 'Cera', stock: 0, stockMinimo: 0 }] }, { ahora: AHORA });
  assert.equal(uno.titulo, 'Se terminó Cera');
  const [varios] = armarPropuestas(
    {
      productos: [
        { nombre: 'Cera', stock: 0, stockMinimo: 2 },
        { nombre: 'Gel', stock: 2, stockMinimo: 2 },
        { nombre: 'Tónico', stock: 9, stockMinimo: 2 },
      ],
    },
    { ahora: AHORA },
  );
  assert.equal(varios.titulo, '2 productos para reponer');
  assert.equal(varios.detalle, 'Cera, Gel.');
});
