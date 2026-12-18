// Deshacer un cobro (lib/anulaciones.js), con una base de mentira que anota lo que se le pide.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deshacerCobro, deshacerFiado, llegaATiempo, nacioConElCobro } from '../src/lib/anulaciones.js';

const hace = (min) => new Date(Date.now() - min * 60_000);

function base({ pago, turno, movimientos = [], usos = [], ventas = [] }) {
  const hechos = [];
  const anotar = (que) => async (a) => { hechos.push([que, a]); return { count: 1, stock: 9 }; };
  const tx = {
    pago: { findFirst: async () => pago && { ...pago, turno }, deleteMany: anotar('pago-') },
    turno: { findFirst: async () => turno, delete: anotar('turno-'), update: anotar('turno') },
    movimientoPuntos: { findFirst: async ({ where }) => movimientos.find((m) => m.tipo === where.tipo) || null, delete: anotar('mov-') },
    cliente: { update: anotar('cliente') },
    progresoSello: { updateMany: anotar('sello') },
    paseUso: { findMany: async () => usos, delete: anotar('uso-') },
    pase: { update: anotar('pase') },
    venta: { findMany: async () => ventas, updateMany: anotar('venta') },
    producto: { findFirst: async ({ where }) => ({ id: where.id }), update: anotar('producto') },
    movimientoStock: { createMany: anotar('kardex') },
    deuda: { delete: anotar('deuda-') },
  };
  return { tx, de: (que) => hechos.filter(([q]) => q === que).map(([, a]) => a) };
}

const servicio = { duracion: 30 };
const reservado = { id: 7, clienteId: 3, servicioId: 2, servicio, fecha: hace(60), creadoEn: hace(3000), deuda: null };
const pago = { id: 5, fecha: hace(1), metodo: 'EFECTIVO', mpPaymentId: null };

test('un cobro común: el turno vuelve a quedar por cobrar y los puntos se devuelven', async () => {
  const b = base({
    pago, turno: reservado,
    movimientos: [{ id: 1, tipo: 'ACUMULACION', puntos: 50 }, { id: 2, tipo: 'CANJE', puntos: 20 }],
    usos: [{ id: 4, paseId: 8 }],
    ventas: [{ id: 6, items: [{ productoId: 11, cantidad: 2 }] }],
  });
  await deshacerCobro(b.tx, { pagoId: 5, negocioId: 1 });
  assert.deepEqual(b.de('pago-')[0].where, { id: 5, negocioId: 1 });
  assert.equal(b.de('turno')[0].data.estado, 'PENDIENTE');
  assert.deepEqual(b.de('cliente').map((a) => a.data.puntos.increment), [-50, 20]);
  assert.deepEqual(b.de('pase')[0].data.cantidadUsada, { decrement: 1 });
  assert.deepEqual(b.de('producto')[0].data.stock, { increment: 2 });
  assert.equal(b.de('turno-').length, 0);
});

test('si vino sin turno, el turno que anotó el cobro se borra', async () => {
  const creadoEn = hace(1);
  const turno = { ...reservado, creadoEn, fecha: new Date(creadoEn.getTime() - 30 * 60_000) };
  assert.ok(nacioConElCobro(turno, pago.fecha));
  assert.ok(!nacioConElCobro(reservado, pago.fecha));
  const b = base({ pago, turno });
  await deshacerCobro(b.tx, { pagoId: 5, negocioId: 1 });
  assert.equal(b.de('turno-').length, 1);
});

test('el fiado de ese cobro se borra; uno de antes queda', async () => {
  const nuevo = base({ pago, turno: { ...reservado, deuda: { id: 9, creadoEn: pago.fecha, estado: 'ABIERTA', abonos: [] } } });
  await deshacerCobro(nuevo.tx, { pagoId: 5, negocioId: 1 });
  assert.equal(nuevo.de('deuda-').length, 1);
  const viejo = base({ pago, turno: { ...reservado, deuda: { id: 9, creadoEn: hace(900), estado: 'ABIERTA', abonos: [] } } });
  await deshacerCobro(viejo.tx, { pagoId: 5, negocioId: 1 });
  assert.equal(viejo.de('deuda-').length, 0);
  assert.equal(viejo.de('turno')[0].data.estado, 'FALTA_PAGAR');
});

test('no se deshace lo viejo, lo de MercadoPago ni un fiado que ya tiene pagos', async () => {
  assert.ok(llegaATiempo(hace(9)) && !llegaATiempo(hace(11)));
  const falla = (datos) => assert.rejects(deshacerCobro(base(datos).tx, { pagoId: 5, negocioId: 1 }));
  await falla({ pago: { ...pago, fecha: hace(11) }, turno: reservado });
  await falla({ pago: { ...pago, mpPaymentId: 'x' }, turno: reservado });
  await falla({ pago: null });
  const conAbono = { ...reservado, deuda: { id: 9, creadoEn: hace(1), abonos: [{}] } };
  await assert.rejects(deshacerFiado(base({ turno: conAbono }).tx, { turnoId: 7, negocioId: 1 }));
});
