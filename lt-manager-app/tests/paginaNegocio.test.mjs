import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RUBROS_INFO, CATEGORIAS, MODOS, modulosDe, rubroValido, accionDe } from '../src/lib/rubros.js';
import {
  limpiarWhatsapp,
  limpiarInstagram,
  limpiarWeb,
  normalizarPagina,
  linkWhatsapp,
  mensajePedido,
} from '../src/lib/paginaNegocio.js';

test('cada rubro tiene categoría y modo válidos, sin claves repetidas', () => {
  const claves = new Set();
  for (const r of RUBROS_INFO) {
    assert.ok(!claves.has(r.key), `repetido: ${r.key}`);
    claves.add(r.key);
    assert.ok(CATEGORIAS.some((c) => c.key === r.categoria), `${r.key} sin categoría`);
    assert.ok(MODOS[r.modo], `${r.key} con modo raro`);
    assert.ok(r.campos.length > 0, `${r.key} sin campos propios`);
  }
  for (const c of CATEGORIAS) assert.ok(RUBROS_INFO.some((r) => r.categoria === c.key), `categoría vacía: ${c.key}`);
});

test('los rubros de antes siguen existiendo con el mismo menú', () => {
  for (const k of ['BARBERIA', 'ESTETICA', 'GIMNASIO', 'COMERCIO', 'ALMACEN', 'CARNICERIA', 'VERDULERIA', 'FERRETERIA', 'FARMACIA', 'RESTAURANTE', 'LAVANDERIA']) {
    assert.ok(rubroValido(k), k);
  }
  assert.deepEqual(modulosDe('GIMNASIO'), ['dashboard', 'turnos', 'clases', 'clientes', 'servicios', 'ventas', 'gastos', 'panorama', 'ia']);
  assert.deepEqual(modulosDe('COMERCIO'), ['dashboard', 'ventas', 'productos', 'clientes', 'gastos', 'panorama', 'mensajes', 'ia']);
  assert.ok(modulosDe('DISTRIBUIDORA').includes('compras'));
  assert.equal(rubroValido('INVENTADO'), false);
  assert.equal(accionDe('RESTAURANTE'), 'Reservar mesa');
  assert.equal(accionDe('DISTRIBUIDORA'), 'Pedido mayorista');
});

test('WhatsApp, Instagram y web se limpian', () => {
  assert.equal(limpiarWhatsapp('11 5555-1234'), '5491155551234');
  assert.equal(limpiarWhatsapp('+54 9 11 5555 1234'), '5491155551234');
  assert.equal(limpiarWhatsapp('123'), '');
  assert.equal(limpiarInstagram('https://instagram.com/barberia.demo/'), 'barberia.demo');
  assert.equal(limpiarInstagram('@mi_local'), 'mi_local');
  assert.equal(limpiarInstagram('no válido!'), '');
  assert.equal(limpiarWeb('milocal.com.ar'), 'https://milocal.com.ar');
  assert.equal(limpiarWeb('javascript:alert(1)'), '');
});

test('normalizarPagina deja solo los campos del rubro', () => {
  const p = normalizarPagina(
    { perfil: { pedidoMinimo: '$100.000', obrasSociales: 'OSDE' }, serviciosOcultos: [3, '3', 'x', -1], whatsapp: '1155551234' },
    'DISTRIBUIDORA'
  );
  assert.deepEqual(p.perfil, { pedidoMinimo: '$100.000' });
  assert.deepEqual(p.serviciosOcultos, [3]);
  assert.equal(p.whatsapp, '5491155551234');
  assert.deepEqual(normalizarPagina(null, 'BARBERIA').perfil, {});
});

test('el pedido arma un mensaje legible y un link de WhatsApp', () => {
  const m = mensajePedido({
    negocio: 'Distribuidora Sur',
    mayorista: true,
    items: [{ nombre: 'Yerba 1 kg', cantidad: 10, unidad: 'pack', precio: 4500 }],
    total: 45000,
    nombre: 'Kiosco Ana',
    empresa: '20-12345678-9',
  });
  assert.match(m, /pedido mayorista/);
  assert.match(m, /10 pack Yerba 1 kg/);
  assert.match(m, /CUIT: 20-12345678-9/);
  assert.ok(linkWhatsapp('1155551234', m).startsWith('https://wa.me/5491155551234?text='));
  assert.equal(linkWhatsapp('', m), '');
});

// Vista previa y página pública usan la misma función: lo que ve el cliente.
import { paginaParaCliente, serviciosParaCliente, productosParaCliente } from '../src/lib/paginaNegocio.js';

test('paginaParaCliente: Básico ve la versión simple y un aviso vencido no viaja', () => {
  const normal = normalizarPagina(
    { tono: 'azul', preguntas: [{ p: '¿Hay estacionamiento?', r: 'Sí' }], aviso: { texto: 'Cerrado', hasta: '2026-12-10' } },
    'BARBERIA'
  );
  const completa = paginaParaCliente({ pagina: normal, rubro: 'BARBERIA', completa: true, hoyIso: '2026-12-12' });
  assert.equal(completa.preguntas.length, 1);
  assert.equal(completa.aviso, null);
  const simple = paginaParaCliente({ pagina: normal, rubro: 'BARBERIA', completa: false, hoyIso: '2026-12-01' });
  assert.equal(simple.tono, 'verde');
  assert.deepEqual(simple.preguntas, []);
});

test('servicios y productos ocultos no se muestran; mayorista usa su precio', () => {
  const servicios = [{ id: 1, nombre: 'Corte', precio: 9000, duracion: 30 }, { id: 2, nombre: 'Barba', precio: 5000, duracion: 20 }];
  assert.deepEqual(serviciosParaCliente(servicios, [2]).map((s) => s.id), [1]);
  const productos = [{ id: 5, nombre: 'Yerba', precio: 3000, precioMayorista: 2500, stock: 0 }];
  const [p] = productosParaCliente(productos, [], 'mayorista');
  assert.equal(p.precio, 2500);
  assert.equal(p.hay, false);
});
