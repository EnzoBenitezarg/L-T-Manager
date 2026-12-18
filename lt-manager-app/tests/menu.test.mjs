// Tests del menú: qué ve cada rubro y cada rol.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armarMenu, seccionActiva } from '../src/lib/menu.js';
import { PRESETS_RUBRO } from '../src/lib/navegacion.js';

const DUENIO = { rol: 'DUENIO' };
const EMPLEADO = { rol: 'EMPLEADO' };
const ids = (m) => m.secciones.map((s) => s.id);
const pantallas = (m) => m.secciones.flatMap((s) => s.pestanias.map((p) => p.key));

test('barbería: cinco secciones, una pregunta cada una', () => {
  const m = armarMenu({ rubro: 'BARBERIA' }, DUENIO);
  assert.deepEqual(m.secciones.map((s) => s.label), ['Hoy', 'Agenda', 'Caja', 'Clientes', 'Negocio']);
  const de = (id) => m.secciones.find((s) => s.id === id).pestanias.map((p) => p.key);
  assert.deepEqual(de('hoy'), ['dashboard', 'ia']);
  assert.ok(de('clientes').includes('mensajes'));
  assert.ok(['servicios', 'productos', 'panorama', 'pagina'].every((k) => de('negocio').includes(k)));
  assert.deepEqual(m.acciones.map((a) => a.id), ['cobrar', 'turno', 'vender', 'gasto', 'cliente']);
  assert.equal(m.secciones.at(-1).href, '/negocio');
  assert.equal(seccionActiva(m.secciones, '/negocio').id, 'negocio');
});

test('Caja es una sola fila de pestañas, según lo que tenga la persona', () => {
  const caja = (neg, quien) => armarMenu(neg, quien).secciones.find((s) => s.id === 'caja').vistas.map((v) => v.label);
  assert.deepEqual(caja({ rubro: 'BARBERIA' }, DUENIO), ['Cobrar', 'Vender', 'Fiado', 'Gastos', 'Movimientos']);
  assert.deepEqual(caja({ rubro: 'ALMACEN' }, DUENIO), ['Vender', 'Fiado', 'Gastos', 'Movimientos']);
  const soloCobros = { rol: 'EMPLEADO', modulosPermitidos: '["turnos","cobros"]' };
  assert.deepEqual(caja({ rubro: 'BARBERIA' }, soloCobros), ['Cobrar', 'Fiado', 'Movimientos']);
});

test('el fiado se ve aunque el negocio tenga módulos guardados de antes', () => {
  const m = armarMenu({ rubro: 'ALMACEN', modulos: '["dashboard","ventas"]' }, DUENIO);
  assert.ok(pantallas(m).includes('cobros'));
});

test('almacén: Stock en lugar de Agenda y Vender primero', () => {
  const m = armarMenu({ rubro: 'ALMACEN' }, DUENIO);
  assert.deepEqual(ids(m), ['hoy', 'stock', 'caja', 'clientes', 'negocio']);
  assert.ok(!pantallas(m).includes('turnos'));
  assert.deepEqual(m.acciones.map((a) => a.id), ['vender', 'cobrar', 'gasto', 'cliente']);
});

test('gimnasio: ve Socios y las Clases dentro de Agenda', () => {
  const m = armarMenu({ rubro: 'GIMNASIO' }, DUENIO);
  assert.ok(m.secciones.some((s) => s.label === 'Socios'));
  assert.ok(m.secciones.find((s) => s.id === 'agenda').pestanias.some((p) => p.key === 'clases'));
});

test('el empleado no ve números, gastos, compras, la página ni ajustes', () => {
  const m = armarMenu({ rubro: 'BARBERIA' }, EMPLEADO);
  assert.ok(pantallas(m).includes('mizona'));
  assert.ok(!['panorama', 'pagina', 'gastos', 'compras'].some((k) => pantallas(m).includes(k)));
  assert.equal(m.ajustes, null);
});

test('un empleado sin caja no tiene el botón de cobrar', () => {
  const m = armarMenu({ rubro: 'BARBERIA' }, { rol: 'EMPLEADO', modulosPermitidos: '["turnos"]' });
  assert.deepEqual(m.acciones.map((a) => a.id), ['turno']);
  assert.deepEqual(m.secciones.map((s) => s.label), ['Agenda']);
});

test('ninguna pantalla queda sin lugar en el menú, en ningún rubro', () => {
  for (const rubro of Object.keys(PRESETS_RUBRO)) {
    const m = armarMenu({ rubro }, DUENIO);
    const visibles = [...m.secciones.flatMap((s) => s.pestanias.map((p) => p.href)), m.ajustes.href];
    for (const d of m.destinos) assert.ok(visibles.includes(d.id.slice(3)), `${rubro}: falta ${d.id}`);
  }
});

test('gastos prende la sección Caja; una ruta parecida no', () => {
  const { secciones } = armarMenu({ rubro: 'BARBERIA' }, DUENIO);
  assert.equal(seccionActiva(secciones, '/gastos').id, 'caja');
  assert.equal(seccionActiva(secciones, '/clientes/membresias').id, 'clientes');
  assert.equal(seccionActiva(secciones, '/turnosx'), null);
  assert.equal(seccionActiva(secciones, '/ia').id, 'hoy');
  assert.equal(seccionActiva(secciones, '/mensajes').id, 'clientes');
});

test('la portada de Negocio muestra todas sus pantallas, en todos los rubros', () => {
  for (const rubro of Object.keys(PRESETS_RUBRO)) {
    const m = armarMenu({ rubro }, DUENIO);
    const enPortada = m.grupos.flatMap((g) => g.pantallas.map((p) => p.key)).sort();
    const suyas = m.secciones.find((s) => s.id === 'negocio').pestanias.map((p) => p.key).sort();
    assert.deepEqual(enPortada, suyas, rubro);
  }
});

test('ninguna pantalla aparece en dos secciones', () => {
  for (const rubro of ['BARBERIA', 'ALMACEN', 'GIMNASIO', 'DISTRIBUIDORA']) {
    const todas = pantallas(armarMenu({ rubro }, DUENIO));
    assert.equal(new Set(todas).size, todas.length, rubro);
  }
});
