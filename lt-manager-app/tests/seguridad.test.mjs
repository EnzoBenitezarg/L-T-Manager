import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearTokenSesion, leerTokenSesion, DURACION_SESION_S } from '../src/lib/sesion.js';
import { firmaRefreshToken, verificarTokenReset } from '../src/lib/tokens.js';
import { celdaCsv } from '../src/lib/csv.js';
import { idDelNegocio } from '../src/lib/pertenencia.js';
import { puedeEditarMiembro } from '../src/lib/permisos.js';
import { configEditable } from '../src/lib/negocioConfig.js';

test('la sesión vence sola y no acepta firmas tocadas ni el formato viejo', () => {
  const token = crearTokenSesion(7, 2, 1000);
  assert.deepEqual(leerTokenSesion(token, 2000), { id: 7, version: 2 });
  assert.equal(leerTokenSesion(token, 1000 + DURACION_SESION_S * 1000 + 1), null);
  assert.equal(leerTokenSesion(token.replace(/^7/, '8'), 2000), null);
  assert.equal(leerTokenSesion('7.2.abcdef', 2000), null);
});

test('el link de recuperación lleva la versión de la cuenta', () => {
  assert.deepEqual(verificarTokenReset(firmaRefreshToken('a@b.com', 3)), { email: 'a@b.com', version: 3 });
  assert.equal(verificarTokenReset('basura'), null);
});

test('el CSV neutraliza fórmulas sin romper los importes negativos', () => {
  assert.equal(celdaCsv('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(celdaCsv('\t@cmd'), '"\'\t@cmd"');
  assert.equal(celdaCsv('-1500.00'), '"-1500.00"');
  assert.equal(celdaCsv('-2+3'), '"\'-2+3"');
});

test('un id de otro negocio se rechaza', async () => {
  const modelo = { findFirst: async ({ where }) => (where.id === 1 && where.negocioId === 10 ? { id: 1 } : null) };
  assert.equal(await idDelNegocio(modelo, '1', 10), 1);
  assert.equal(await idDelNegocio(modelo, 1, 11), false);
  assert.equal(await idDelNegocio(modelo, 'x', 10), false);
  assert.equal(await idDelNegocio(modelo, null, 10), null);
});

test('un encargado no puede tocar la ficha del dueño', () => {
  const negocio = { usuarioId: 1 };
  const encargado = [{ id: 2 }, negocio, { rol: 'ADMIN' }];
  assert.equal(puedeEditarMiembro(...encargado, { rol: 'ADMIN', usuarioId: 1 }), false);
  assert.equal(puedeEditarMiembro(...encargado, { rol: 'DUENIO', usuarioId: 3 }), false);
  assert.equal(puedeEditarMiembro(...encargado, { rol: 'EMPLEADO', usuarioId: 4 }), true);
  assert.equal(puedeEditarMiembro({ id: 1 }, negocio, null, { rol: 'DUENIO', usuarioId: 1 }), true);
});

test('reservas y página son del dueño; ultimosJobs no lo escribe nadie', () => {
  const entrada = { reservas: {}, pagina: {}, ultimosJobs: { x: 1 }, fiados: 1 };
  assert.deepEqual(configEditable(entrada, false), { fiados: 1 });
  assert.deepEqual(configEditable(entrada, true), { fiados: 1, reservas: {}, pagina: {} });
  assert.deepEqual(configEditable('x', true), {});
});
