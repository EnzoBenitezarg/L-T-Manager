// Tests de Milo: qué propone y cómo se aplica. La base se reemplaza por una falsa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const tablas = {
  cliente: [{ id: 7, nombre: 'Juan Pérez', telefono: '11', email: null, etiquetas: null }],
  servicio: [
    { id: 3, nombre: 'Corte', precio: 9000, duracion: 30, descripcion: null, iva: 0 },
    { id: 4, nombre: 'Corte y barba', precio: 14000, duracion: 45, descripcion: null, iva: 0 },
  ],
  producto: [{ id: 5, nombre: 'Shampoo', precio: 4000, stock: 12, stockMinimo: 3, unidad: 'unidad' }],
  gasto: [],
  turno: [],
};

// Imita lo justo de Prisma: filtra por id o nombre y devuelve SOLO lo pedido en `select`.
const modelo = (filas) => {
  const buscar = ({ where, select }) =>
    filas
      .filter((f) => (where.id ? f.id === where.id : f.nombre.toLowerCase().includes(where.nombre.contains.toLowerCase())))
      .map((f) => Object.fromEntries(Object.keys(select).map((k) => [k, f[k]])));
  return { findMany: async (q) => buscar(q), findFirst: async (q) => buscar(q)[0] || null };
};
globalThis.__prismaFalso = Object.fromEntries(Object.entries(tablas).map(([k, v]) => [k, modelo(v)]));

registerHooks({
  resolve(pedido, contexto, siguiente) {
    if (pedido === './prisma' || pedido === '@/lib/prisma') {
      return { url: 'data:text/javascript,export default globalThis.__prismaFalso', shortCircuit: true };
    }
    return siguiente(/^\.\/[\w-]+$/.test(pedido) ? `${pedido}.js` : pedido, contexto);
  },
});

const { prepararAccion } = await import('../src/lib/iaHerramientas.js');
const { aplicarAcciones, tarjetaDe } = await import('../src/lib/agente/propuestas.js');
const { responderSimple } = await import('../src/lib/agente/intenciones.js');

const preparar = (tool, args) => prepararAccion({ negocioId: 1, tool, args });

test('cambiar el precio de un producto no le borra el stock', async () => {
  const { ok, preparacion } = await preparar('editar_producto', { producto: 'Shampoo', precio: 5000 });
  assert.equal(ok, true);
  assert.equal(preparacion.entidadId, 5);
  assert.equal(preparacion.cuerpo.stock, 12);
  assert.equal(preparacion.cuerpo.nombre, 'Shampoo');
  assert.deepEqual(preparacion.cambios, [{ etiqueta: 'Precio', antes: 4000, despues: 5000 }]);
});

test('un turno sale con los ids y la tarjeta muestra los nombres', async () => {
  const { preparacion } = await preparar('crear_turno', { cliente: 'juan', servicio: 'Corte', fecha: '2026-12-15 10:00' });
  assert.equal(preparacion.cuerpo.clienteId, 7);
  assert.equal(preparacion.cuerpo.servicioId, 3, 'gana el nombre exacto');
  assert.deepEqual(
    preparacion.detalle.map((d) => d.valor),
    ['Juan Pérez', 'Corte', '2026-12-15 10:00']
  );
});

test('si el cliente no existe, avisa quién falta', async () => {
  const r = await preparar('crear_turno', { cliente: 'Zulma', servicio: 'Corte', fecha: '2026-12-15 10:00' });
  assert.equal(r.ok, false);
  assert.deepEqual(r.falta, { objetivo: 'cliente', termino: 'Zulma' });
});

test('una acción que no existe se rechaza', async () => {
  assert.equal((await preparar('borrar_todo', {})).ok, false);
});

test('aplicarAcciones sigue aunque una falle y junta lo creado', async () => {
  const respuestas = [
    { ok: true, body: { ok: true, creado: { entidad: 'gasto', id: 1 } } },
    { ok: false, body: { error: 'Ese horario está ocupado' } },
  ];
  const pedir = async () => {
    const r = respuestas.shift();
    return { ok: r.ok, json: async () => r.body };
  };
  const r = await aplicarAcciones([{ id: 'a' }, { id: 'b' }], pedir);
  assert.equal(r.hechas, 1);
  assert.deepEqual(r.creados, [{ entidad: 'gasto', id: 1 }]);
  assert.match(r.mensaje, /1 de 2\. Ese horario está ocupado/);
});

test('varias acciones se aprueban juntas y la más delicada manda', () => {
  const t = tarjetaDe([
    { verbo: 'Crear cliente', nivel: 'CONFIRMAR', detalle: [{ etiqueta: 'Nombre', valor: 'Ana' }] },
    { verbo: 'Editar producto', nivel: 'CONFIRMAR_FUERTE', entidad: 'Gel', cambios: [{ etiqueta: 'Precio', antes: 1, despues: 2 }] },
  ]);
  assert.equal(t.nivel, 'CONFIRMAR_FUERTE');
  assert.deepEqual(t.detalle.map((d) => d.valor), ['Ana', 'Gel. Precio: 1 a 2']);
});

test('un pedido que empieza con "dale" no se toma como un gracias', () => {
  assert.equal(responderSimple('dale, agendá a Juan mañana a las 10', {}), null);
  assert.equal(responderSimple('ayuda a cargar un gasto de luz', {}), null);
  assert.ok(responderSimple('gracias', {}));
  assert.ok(responderSimple('qué podés hacer', {}));
});

test('alguien que no es cliente: la acción queda armada con su nombre', async () => {
  const { ok, preparacion } = await preparar('crear_turno', {
    cliente: { nuevo: 'Sofía Paz' },
    servicio: 'Corte',
    fecha: '2030-03-10 10:00',
  });
  assert.equal(ok, true);
  assert.equal(preparacion.cuerpo.clienteId, null);
  assert.equal(preparacion.detalle.find((d) => d.etiqueta === 'Cliente').valor, 'Sofía Paz (cliente nuevo)');
  // Solo donde tiene sentido: no se edita un cliente que no existe.
  const malo = await preparar('cobrar_fiado', { cliente: { nuevo: 'Sofía Paz' } });
  assert.equal(malo.ok, false);
});

test('la tarjeta crea primero al cliente y le pasa su id a lo que depende', async () => {
  const pedidos = [];
  const pedir = async (_url, { body }) => {
    const datos = JSON.parse(body);
    pedidos.push(datos);
    const creado = datos.tool === 'crear_cliente' ? { entidad: 'cliente', id: 99 } : { entidad: 'turno', id: 5 };
    return { ok: true, json: async () => ({ ok: true, creado }) };
  };
  const r = await aplicarAcciones(
    [
      { id: 'a', tool: 'crear_cliente', args: { nombre: 'Sofía Paz' }, huella: 'h1' },
      { id: 'b', tool: 'crear_turno', args: { cliente: { nuevo: 'Sofía Paz' } }, huella: 'h2', dependeDe: 'a' },
    ],
    pedir
  );
  assert.equal(r.hechas, 2);
  assert.equal(pedidos[1].clienteNuevoId, 99);
  assert.equal(pedidos[0].clienteNuevoId, undefined);
});

test('si no se pudo crear el cliente, lo que dependía no se manda', async () => {
  let llamadas = 0;
  const pedir = async () => {
    llamadas += 1;
    return { ok: false, json: async () => ({ error: 'Ya existe un cliente con ese teléfono.' }) };
  };
  const r = await aplicarAcciones(
    [
      { id: 'a', tool: 'crear_cliente', args: { nombre: 'Sofía Paz' }, huella: 'h1' },
      { id: 'b', tool: 'crear_turno', args: { cliente: { nuevo: 'Sofía Paz' } }, huella: 'h2', dependeDe: 'a' },
    ],
    pedir
  );
  assert.equal(llamadas, 1);
  assert.equal(r.hechas, 0);
  assert.equal(r.errores.length, 2);
});
