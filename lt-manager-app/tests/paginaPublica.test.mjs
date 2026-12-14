// Página pública: paletas, sellos, preguntas, datos de empresa y las cuentas
// de la pantalla (iniciales, horarios para Google, fechas).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATEGORIAS } from '../src/lib/rubros.js';
import { SELLOS, MAX_SELLOS, limpiarSellos, sellosParaCategoria } from '../src/lib/sellos.js';
import {
  TONOS,
  normalizarPagina,
  cuitValido,
  formatearCuit,
  avisoVigente,
  limpiarEmail,
  limpiarTelefono,
  MAX_PREGUNTAS,
  PREGUNTAS_SUGERIDAS,
} from '../src/lib/paginaNegocio.js';
import { iniciales, agrupar, horariosSchema, enlacesCalendario, tintaSobre } from '../src/app/reservar/[negocioId]/utilidades.js';

// Los dibujos viven en un .jsx: se leen las claves del archivo.
const pictos = new Set(
  [...readFileSync(new URL('../src/components/ui/Picto.jsx', import.meta.url), 'utf8').matchAll(/^ {2}(\w+): \{ f:/gm)].map((m) => m[1])
);

test('cada sello y cada categoría tienen su dibujo', () => {
  for (const s of SELLOS) assert.ok(pictos.has(s.picto), `falta el picto ${s.picto} del sello ${s.key}`);
  for (const c of CATEGORIAS) assert.ok(pictos.has(c.key), `falta el picto de la categoría ${c.key}`);
  for (const a of ['whatsapp', 'mapa', 'llamar', 'mail', 'instagram', 'compartir', 'megafono', 'pregunta']) assert.ok(pictos.has(a), a);
});

test('los sellos se limpian, no se repiten y tienen tope', () => {
  assert.deepEqual(limpiarSellos(['wifi', 'wifi', 'inventado', 3]), ['wifi']);
  assert.equal(limpiarSellos(SELLOS.map((s) => s.key)).length, MAX_SELLOS);
  assert.deepEqual(limpiarSellos('wifi'), []);
  const empresas = sellosParaCategoria('empresas');
  assert.equal(empresas.length, SELLOS.length);
  assert.ok(empresas.findIndex((s) => s.key === 'facturaA') < empresas.findIndex((s) => s.key === 'sinTacc'));
});

test('CUIT con dígito verificador', () => {
  assert.equal(cuitValido('20-12345678-6'), true);
  assert.equal(cuitValido('20123456786'), true);
  assert.equal(cuitValido('20-12345678-9'), false);
  assert.equal(cuitValido('123'), false);
  assert.equal(formatearCuit('20123456786'), '20-12345678-6');
});

test('normalizarPagina: tono, galería, preguntas, aviso y empresa', () => {
  const p = normalizarPagina(
    {
      tono: 'violeta',
      portada: 'mosaico',
      insignia: 'dibujo',
      preguntas: [{ p: '¿Hacen envíos?', r: 'Sí, a CABA.' }, { p: 'Sin respuesta', r: '' }, ...Array(10).fill({ p: 'a', r: 'b' })],
      aviso: { texto: '  Cerramos el lunes  ', hasta: '31/12' },
      empresa: { razonSocial: 'Norte SRL', cuit: '20-12345678-9', iva: 'Otro' },
      email: 'VENTAS@Norte.com.ar ',
      telefono: 'llamar al 011 4555-1234',
    },
    'DISTRIBUIDORA'
  );
  assert.equal(p.tono, 'verde', 'un tono desconocido vuelve al verde');
  assert.equal(p.portada, 'mosaico');
  assert.equal(p.insignia, 'dibujo');
  assert.equal(p.preguntas.length, MAX_PREGUNTAS);
  assert.deepEqual(p.preguntas[0], { p: '¿Hacen envíos?', r: 'Sí, a CABA.' });
  assert.deepEqual(p.aviso, { texto: 'Cerramos el lunes', hasta: '' });
  assert.deepEqual(p.empresa, { razonSocial: 'Norte SRL', cuit: '', iva: '' });
  assert.equal(p.email, 'ventas@norte.com.ar');
  assert.equal(p.telefono, '011 4555-1234');
  assert.ok(TONOS.some((t) => t.key === 'verde'));
  for (const modo of ['turnos', 'catalogo', 'mayorista', 'consulta']) assert.ok(PREGUNTAS_SUGERIDAS[modo].length >= 3, modo);
});

test('el aviso se ve hasta su fecha, inclusive', () => {
  assert.equal(avisoVigente({ texto: 'Vacaciones', hasta: '2026-12-20' }, '2026-12-20'), true);
  assert.equal(avisoVigente({ texto: 'Vacaciones', hasta: '2026-12-20' }, '2026-12-21'), false);
  assert.equal(avisoVigente({ texto: 'Siempre', hasta: '' }, '2030-01-01'), true);
  assert.equal(avisoVigente({ texto: '', hasta: '' }, '2026-01-01'), false);
});

test('email y teléfono', () => {
  assert.equal(limpiarEmail('hola@'), '');
  assert.equal(limpiarEmail('a b@c.com'), '');
  assert.equal(limpiarTelefono('12'), '');
  assert.equal(limpiarTelefono('+54 11 4555-1234'), '+54 11 4555-1234');
});

test('iniciales para la insignia', () => {
  assert.equal(iniciales('Barbería Demo'), 'BD');
  assert.equal(iniciales('Casa de Té'), 'CT');
  assert.equal(iniciales('Kiosco'), 'KI');
  assert.equal(iniciales('  '), '?');
});

test('cuentas de la página', () => {
  assert.deepEqual(agrupar(['09:00', '12:30', '13:00', '19:00']).map((g) => g.horas.length), [2, 1, 1]);
  const horarios = [{ diaSemana: 1, abierto: true, apertura: '09:00', cierre: '18:00' }];
  assert.deepEqual(horariosSchema(horarios, {}), ['Mo 09:00-18:00']);
  const cal = enlacesCalendario({ fecha: '2026-12-14', hora: '10:00', duracion: 30, servicio: 'Corte', negocio: 'Demo', direccion: 'Av. Santa Fe 3200' });
  assert.match(cal.google, /dates=20261214T100000\/20261214T103000/);
  assert.match(cal.google, /location=Av\.%20Santa%20Fe%203200/);
  assert.match(cal.ics, /LOCATION:Av\. Santa Fe 3200/);
  assert.equal(tintaSobre('#ffd45e'), '#10201a');
  assert.equal(tintaSobre('#0f5b47'), '#ffffff');
});

test('simplificarPagina (plan Básico) esconde lo avanzado y conserva contacto', async () => {
  const { normalizarPagina, simplificarPagina } = await import('../src/lib/paginaNegocio.js');
  const p = normalizarPagina({ whatsapp: '1155551234', tono: 'bordo', portada: 'mosaico', sellos: ['wifi'], preguntas: [{ p: '¿Hola?', r: 'Sí' }], aviso: { texto: 'Cerrado', hasta: '' } }, 'BARBERIA');
  const s = simplificarPagina(p);
  assert.equal(s.whatsapp, p.whatsapp);
  assert.equal(s.tono, 'verde');
  assert.equal(s.portada, 'carrusel');
  assert.deepEqual([s.sellos, s.preguntas, s.aviso], [[], [], null]);
  assert.equal(p.tono, 'bordo'); // no modifica el original
});
