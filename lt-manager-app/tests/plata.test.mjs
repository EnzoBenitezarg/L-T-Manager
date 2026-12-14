// Tests de plata de Milo: cuentas, tarjetas y rutas. La base es falsa: ninguna
// prueba escribe datos reales.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';

const SRC = new URL('../src/', import.meta.url);

// Cada test define qué devuelve la base; lo que no define vuelve vacío. `llamadas`
// guarda lo que se intentó escribir.
let respuestas = {};
let llamadas = [];
const modelo = (nombre) =>
  new Proxy({}, {
    get: (_, metodo) => async (q) => {
      const clave = `${nombre}.${metodo}`;
      if (/create|update|delete/.test(metodo)) llamadas.push([clave, q.data, q.where]);
      const r = respuestas[clave];
      if (r !== undefined) return typeof r === 'function' ? r(q) : r;
      if (metodo === 'findMany') return [];
      if (metodo === 'updateMany') return { count: 1 };
      if (metodo === 'aggregate') return { _sum: {} };
      return metodo === 'create' ? { id: 99 } : null;
    },
  });
const prismaFalso = new Proxy({}, {
  get: (_, k) => (k === '$transaction' ? (fn) => fn(prismaFalso) : modelo(k)),
});
globalThis.__prismaPlata = prismaFalso;
const guarda = () => ({ negocio: { id: 1, config: null }, usuario: { id: 1 } });
globalThis.__guardaPlata = { exigirModulo: guarda, exigirAdmin: guarda, exigirNegocio: guarda };

registerHooks({
  resolve(pedido, contexto, siguiente) {
    // Solo nuestro código: lo de node_modules se resuelve solo.
    if (contexto.parentURL?.includes('node_modules')) return siguiente(pedido, contexto);
    const dato = (js) => ({ url: `data:text/javascript,${encodeURIComponent(js)}`, shortCircuit: true });
    if (/(^\.|@\/lib)\/prisma$/.test(pedido)) return dato('export default globalThis.__prismaPlata');
    if (pedido === '@/lib/apiSegura') {
      return dato('export const { exigirModulo, exigirAdmin, exigirNegocio } = globalThis.__guardaPlata');
    }
    if (pedido === 'next/server') return siguiente('next/server.js', contexto);
    let ruta = pedido.startsWith('@/') ? new URL(pedido.slice(2), SRC).href : pedido;
    if (/^(\.|file:)/.test(ruta) && !/\.\w+$/.test(ruta)) {
      const base = new URL(ruta, contexto.parentURL);
      ruta = existsSync(new URL(`${base.href}.js`)) ? `${base.href}.js` : base.href;
    }
    return siguiente(ruta, contexto);
  },
});

const { prepararAccion } = await import('../src/lib/iaHerramientas.js');
const { calcularCobro } = await import('../src/lib/iaPlata.js');
const { repartirAbono } = await import('../src/lib/abonos.js');
const { aplicarAcciones, tarjetaDe } = await import('../src/lib/agente/propuestas.js');
const { elegirDestino } = await import('../src/lib/agente/router.js');
const cobros = await import('../src/app/api/cobros/route.js');
const deudas = await import('../src/app/api/deudas/route.js');

const JUAN = { id: 7, nombre: 'Juan Pérez' };
const CORTE = { id: 3, nombre: 'Corte', precio: 9000, duracion: 30 };
const turnoDe = (extra = {}) => ({
  id: 50, fecha: new Date(), estado: 'PENDIENTE', senia: 0, cliente: JUAN, servicio: CORTE, pago: null, deuda: null, ...extra,
});

function base(extra = {}) {
  llamadas = [];
  respuestas = {
    'cliente.findMany': [JUAN],
    'cliente.findFirst': JUAN,
    'servicio.findMany': [CORTE],
    'servicio.findFirst': CORTE,
    'producto.findMany': [{ id: 5, nombre: 'Shampoo', precio: 4000, stock: 3 }],
    ...extra,
  };
}
const preparar = (tool, args) => prepararAccion({ negocioId: 1, tool, args });
const pedir = (ruta, metodo, body) => ruta[metodo](new Request('http://x', { method: metodo, body: JSON.stringify(body) }));
const escrito = (clave) => llamadas.filter(([c]) => c === clave).map(([, data]) => data);

test('el ejemplo de Juan: paga la mitad y el resto queda fiado', async () => {
  base({ 'turno.findMany': [turnoDe()] });
  const { preparacion: p } = await preparar('cobrar', { cliente: 'Juan', pagado: 4500, resto: 'FIADO' });
  assert.deepEqual(p.cuerpo, { turnoId: 50, monto: 4500, descuento: 0, propina: 0, fiado: 4500, metodo: 'EFECTIVO' });
  assert.equal(p.resumen, 'Juan Pérez, Corte: $4.500 en efectivo, debe $4.500');

  base({ 'turno.findFirst': { ...turnoDe(), clienteId: 7, servicioId: 3 } });
  const res = await pedir(cobros, 'POST', p.cuerpo);
  assert.equal(res.status, 201);
  assert.equal(escrito('pago.create')[0].monto, 4500);
  assert.deepEqual(
    [escrito('deuda.create')[0].saldo, escrito('deuda.create')[0].turnoId, escrito('deuda.create')[0].clienteId],
    [4500, 50, 7]
  );
  assert.equal(escrito('turno.update')[0].estado, 'COMPLETADO');
});

test('sin turno, el cobro anota uno ya hecho', async () => {
  base();
  const { preparacion: p } = await preparar('cobrar', { cliente: 'Juan', servicio: 'Corte' });
  const res = await pedir(cobros, 'POST', p.cuerpo);
  assert.equal(res.status, 201);
  assert.equal(escrito('turno.create')[0].estado, 'COMPLETADO');
  assert.equal(escrito('pago.create')[0].turnoId, 99);
  assert.equal(escrito('pago.create')[0].monto, 9000);
  assert.equal(escrito('deuda.create').length, 0);
});

test('todo fiado no registra ningún ingreso', async () => {
  base({ 'turno.findMany': [turnoDe()] });
  const { preparacion: p } = await preparar('cobrar', { cliente: 'Juan', pagado: 0, resto: 'FIADO' });
  base({ 'turno.findFirst': { ...turnoDe(), clienteId: 7, servicioId: 3 } });
  assert.equal((await pedir(cobros, 'POST', p.cuerpo)).status, 201);
  assert.equal(escrito('pago.create').length, 0);
  assert.equal(escrito('deuda.create')[0].saldo, 9000);
  assert.equal(escrito('turno.update')[0].estado, 'FALTA_PAGAR');
});

test('un fiado que pasa el tope del cliente no guarda nada', async () => {
  base({
    'turno.findFirst': { ...turnoDe({ cliente: { ...JUAN, topeCredito: 5000 } }), clienteId: 7, servicioId: 3 },
    'deuda.aggregate': { _sum: { saldo: 3000 } },
  });
  const res = await pedir(cobros, 'POST', { turnoId: 50, monto: 4500, metodo: 'EFECTIVO', fiado: 4500 });
  assert.equal(res.status, 400);
  assert.equal(llamadas.length, 0);
});

test('cobrar sin datos sigue rechazado', async () => {
  base();
  assert.equal((await pedir(cobros, 'POST', { monto: 100, metodo: 'EFECTIVO' })).status, 400);
  base({ 'turno.findFirst': turnoDe() });
  assert.equal((await pedir(cobros, 'POST', { turnoId: 50, monto: -5, metodo: 'EFECTIVO' })).status, 400);
  assert.equal(llamadas.length, 0);
});

test('si no pagó justo y no dijo por qué, pregunta', () => {
  assert.match(calcularCobro({ precio: 9000, pagado: 8000 }).error, /fiados o son descuento/);
  assert.match(calcularCobro({ precio: 9000, pagado: 10000 }).error, /propina/);
  assert.deepEqual(calcularCobro({ precio: 9000, pagado: 8000, resto: 'DESCUENTO' }), { monto: 9000, descuento: 1000, propina: 0, fiado: 0 });
  assert.deepEqual(calcularCobro({ precio: 9000, pagado: 10000, resto: 'PROPINA' }), { monto: 9000, descuento: 0, propina: 1000, fiado: 0 });
});

test('la seña ya pagada se descuenta', async () => {
  base({ 'turno.findMany': [turnoDe({ senia: 2000 })] });
  assert.equal((await preparar('cobrar', { cliente: 'Juan' })).preparacion.cuerpo.monto, 7000);
});

test('no cobra dos veces lo mismo', async () => {
  base({ 'turno.findMany': [turnoDe({ pago: { id: 1 } })] });
  assert.match((await preparar('cobrar', { cliente: 'Juan', servicio: 'Corte' })).error, /ya está anotado/);
  base({ 'turno.findFirst': turnoDe({ deuda: { id: 1 } }) });
  assert.match((await preparar('cobrar', { turno: 50 })).error, /ya quedó fiado/);
});

test('con dos turnos sin cobrar, pregunta cuál', async () => {
  base({ 'turno.findMany': [turnoDe(), turnoDe({ id: 51 })] });
  assert.match((await preparar('cobrar', { cliente: 'Juan' })).error, /¿Cuál\?/);
});

test('vender muestra el total y no vende lo que no hay', async () => {
  base();
  const { preparacion: p } = await preparar('vender', { producto: 'Shampoo', cantidad: 2, metodo: 'transferencia' });
  assert.deepEqual(p.cuerpo, { items: [{ productoId: 5, cantidad: 2 }], metodo: 'TRANSFERENCIA', total: 8000 });
  assert.match((await preparar('vender', { producto: 'Shampoo', cantidad: 9 })).error, /quedan 3/);
});

test('"5.000" son cinco mil', async () => {
  base();
  const { preparacion: p } = await preparar('anotar_fiado', { cliente: 'Juan', concepto: 'Gel', total: '$5.000' });
  assert.equal(p.cuerpo.total, 5000);
  assert.equal((await preparar('crear_gasto', { concepto: 'x', monto: 12.5 })).preparacion.cuerpo.monto, 12.5);
});

test('el pago de fiado no puede superar lo que debe', async () => {
  base({ 'deuda.findMany': [{ saldo: 3000 }, { saldo: 2000 }] });
  assert.equal((await preparar('cobrar_fiado', { cliente: 'Juan' })).preparacion.cuerpo.monto, 5000);
  assert.match((await preparar('cobrar_fiado', { cliente: 'Juan', monto: 6000 })).error, /debe \$5\.000/);
  base();
  assert.match((await preparar('cobrar_fiado', { cliente: 'Juan' })).error, /no debe nada/);
});

test('un pago de fiado salda primero la deuda más vieja y cierra su turno', async () => {
  const lista = [
    { id: 1, saldo: 3000, turnoId: 40, negocioId: 1 },
    { id: 2, saldo: 2000, turnoId: null, negocioId: 1 },
  ];
  assert.deepEqual(repartirAbono(lista, 4000).map((p) => [p.deuda.id, p.monto]), [[1, 3000], [2, 1000]]);

  base({ 'deuda.findMany': lista });
  const res = await pedir(deudas, 'PATCH', { clienteId: 7, monto: 4000, metodo: 'EFECTIVO' });
  assert.deepEqual(await res.json(), { ok: true, pendiente: 1000 });
  assert.deepEqual(escrito('deuda.updateMany'), [{ saldo: 0, estado: 'PAGADA' }, { saldo: 1000, estado: 'ABIERTA' }]);
  assert.deepEqual(escrito('turno.updateMany'), [{ estado: 'COMPLETADO' }]);

  base({ 'deuda.findMany': lista });
  assert.equal((await pedir(deudas, 'PATCH', { clienteId: 7, monto: 9000 })).status, 400);
  assert.equal(llamadas.length, 0);
});

test('si otro cobró esa deuda al mismo tiempo, avisa', async () => {
  base({ 'deuda.findMany': [{ id: 1, saldo: 3000, negocioId: 1 }], 'deuda.updateMany': { count: 0 } });
  assert.equal((await pedir(deudas, 'PATCH', { clienteId: 7, monto: 3000 })).status, 409);
  assert.equal(escrito('deudaAbono.create').length, 0);
});

test('la caja muestra el antes', async () => {
  base({ 'caja.findFirst': { apertura: 1000, conteoReal: null } });
  const { preparacion: p } = await preparar('guardar_caja', { apertura: 2000 });
  assert.deepEqual(p.detalle, [{ etiqueta: 'Abres con', valor: '$1.000 a $2.000' }]);
  assert.equal((await preparar('guardar_caja', {})).ok, false);
});

test('con plata no se ofrece deshacer', async () => {
  const ok = async () => ({ ok: true, json: async () => ({ ok: true, creado: { entidad: 'cliente', id: 1 } }) });
  assert.deepEqual((await aplicarAcciones([{ id: 'a' }, { id: 'b', plata: true }], ok)).creados, []);
  assert.equal((await aplicarAcciones([{ id: 'a' }], ok)).creados.length, 1);
  assert.equal(tarjetaDe([{ verbo: 'Cobrar', resumen: 'R' }, { verbo: 'Vender', resumen: 'S' }]).detalle[0].valor, 'R');
});

test('un pedido de plata llega a Milo en vez de abrir una pantalla', () => {
  const destinos = [{ href: '/turnos', texto: 'Turnos' }, { href: '/cobros', texto: 'Cobros' }, { href: '/ventas', texto: 'Ventas' }];
  for (const t of ['cobra el turno de Juan', 'Juan pagó el fiado', 'vendí 2 productos', 'cerrá la caja con 50000', 'Juan se cortó y debe el turno']) {
    assert.equal(elegirDestino(t, destinos), null, t);
  }
  assert.equal(elegirDestino('andá a cobros', destinos)?.href, '/cobros');
});
