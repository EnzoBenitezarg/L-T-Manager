// Milo: preguntas que se contestan sin IA, fechas que entiende y esperas del proveedor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reconocerPregunta, periodoNombrado, diaNombrado, normalizar } from '../src/lib/agente/respuestasLocales.js';
import { leerHora, esperaPedida, ordenarModelos } from '../src/lib/agente/tiempos.js';
import { textoComisiones } from '../src/lib/agente/textos.js';

// Domingo 13 de diciembre de 2026, 11:00.
const AHORA = new Date(2026, 11, 13, 11, 0);
const dia = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

test('reconoce las preguntas comunes sin modelo', () => {
  const r = (m, extra) => reconocerPregunta(m, { ahora: AHORA, ...extra })?.tipo ?? null;
  assert.equal(r('¿quién me debe?'), 'deudores');
  assert.equal(r('cuanto me deben'), 'deudores');
  assert.equal(r('¿qué tengo que reponer?'), 'stock');
  assert.equal(r('se me acabó algo?'), 'stock');
  assert.equal(r('¿qué clientes no vienen hace dos meses?'), 'inactivos');
  assert.equal(r('¿cuántos turnos tengo mañana?'), 'agenda');
  assert.equal(r('¿quién viene el viernes?'), 'agenda');
  assert.equal(r('¿cómo viene el mes?'), 'periodo');
  assert.equal(r('¿cuánto facturé en noviembre?'), 'periodo');
  assert.equal(r('¿cómo me fue la semana pasada?'), 'periodo');
});

test('no confunde órdenes con preguntas', () => {
  const r = (m) => reconocerPregunta(m, { ahora: AHORA });
  assert.equal(r('mandale un mensaje a los que me deben'), null);
  assert.equal(r('cobrale a Juan lo que debe'), null);
  assert.equal(r('agendá un turno mañana a las 10'), null);
  assert.equal(r('cancelá el turno de mañana'), null);
  assert.equal(r('¿cómo cargo un turno?'), null);
  assert.equal(r('hola'), null);
});

test('si pregunta por una parte del período, contesta la IA y no la respuesta rápida', () => {
  const r = (m) => reconocerPregunta(m, { ahora: AHORA });
  assert.equal(r('¿cuánto gasté en la primera semana de diciembre?'), null);
  assert.equal(r('¿cuánto facturé del 1 al 7 de diciembre?'), null);
  assert.equal(r('¿cómo viene el mes comparado con noviembre?'), null);
  assert.equal(r('¿cuánto facturé por día este mes?'), null);
  assert.notEqual(r('¿cuánto facturé en diciembre?'), null);
});

test('pregunta por un cliente solo si nombra a uno', () => {
  const uno = [{ id: 7, nombre: 'Brian Sosa' }];
  assert.deepEqual(reconocerPregunta('¿cuándo vino Brian Sosa por última vez?', { ahora: AHORA, clientes: uno }), { tipo: 'cliente', id: 7 });
  assert.equal(reconocerPregunta('¿cuándo vino Brian?', { ahora: AHORA, clientes: [] }), null);
  const dos = [...uno, { id: 8, nombre: 'Brian Paz' }];
  assert.equal(reconocerPregunta('¿cuándo vino Brian?', { ahora: AHORA, clientes: dos }), null);
});

test('entiende los días', () => {
  const d = (m) => dia(diaNombrado(normalizar(m), AHORA));
  assert.equal(d('mañana'), '2026-12-14');
  assert.equal(d('pasado mañana'), '2026-12-15');
  assert.equal(d('el viernes'), '2026-12-18');
  assert.equal(d('el domingo'), '2026-12-13');
  assert.equal(d('el 20/12'), '2026-12-20');
  assert.equal(diaNombrado('nada que ver', AHORA), null);
});

test('entiende los períodos', () => {
  const p = (m) => {
    const r = periodoNombrado(normalizar(m), AHORA);
    return r && `${dia(r.desde)} ${dia(r.hasta)}`;
  };
  assert.equal(p('este mes'), '2026-12-1 2026-12-13');
  assert.equal(p('el mes pasado'), '2026-11-1 2026-11-30');
  assert.equal(p('en noviembre'), '2026-11-1 2026-11-30');
  // Un mes que todavía no llegó este año es el del año pasado.
  assert.equal(p('en marzo'), '2026-3-1 2026-3-31');
  assert.equal(p('esta semana'), '2026-12-7 2026-12-13');
  assert.equal(p('la semana pasada'), '2026-11-30 2026-12-6');
  assert.equal(p('ayer'), '2026-12-12 2026-12-12');
});

test('lee horas habladas', () => {
  assert.equal(leerHora('9'), '09:00');
  assert.equal(leerHora('14:30'), '14:30');
  assert.equal(leerHora('14.00'), '14:00');
  assert.equal(leerHora('18hs'), '18:00');
  assert.equal(leerHora('25:00'), null);
  assert.equal(leerHora('tarde'), null);
});

test('respeta la espera que pide el proveedor y saltea modelos trabados', () => {
  assert.equal(esperaPedida('{"error":{"details":[{"retryDelay":"4s"}]}}'), 4);
  assert.equal(esperaPedida('{"error":{}}'), null);
  const enfriando = new Map([['a', 2000]]);
  assert.deepEqual(ordenarModelos(['a', 'b', 'c'], enfriando, 1000), ['b', 'c']);
  assert.deepEqual(ordenarModelos(['a', 'b'], new Map([['a', 3000], ['b', 2000]]), 1000), ['b']);
});

test('reconoce preguntas de comisiones, pero no la orden de pagarlas', () => {
  const r = (m) => reconocerPregunta(m, { ahora: AHORA })?.tipo ?? null;
  assert.equal(r('¿cuánto debo de comisiones?'), 'comisiones');
  assert.equal(r('comisiones pendientes'), 'comisiones');
  assert.equal(r('¿cuánto cobró cada barbero?'), 'comisiones');
  assert.equal(r('¿cuánto le debo a los chicos?'), 'comisiones');
  assert.equal(r('pagale la comisión a Lucas'), null);
  assert.equal(r('cerrá las comisiones de diciembre'), null);
});

test('el texto de comisiones suma, filtra por nombre y no inventa', () => {
  const desde = new Date(2026, 11, 1);
  const pendientes = [
    { nombre: 'Lucas Díaz', comision: 18000, propina: 2000, cantidad: 6, desde },
    { nombre: 'Sofía Paz', comision: 9000, propina: 0, cantidad: 1, desde },
  ];
  const todos = textoComisiones(pendientes);
  assert.equal(todos.total, 27000);
  assert.match(todos.texto, /^Debes \$27\.000 de comisiones:/);
  assert.match(todos.texto, /Lucas Díaz: \$18\.000 por 6 cobros .*más \$2\.000 de propinas/);
  assert.match(todos.texto, /Sofía Paz: \$9\.000 por 1 cobro desde/);

  const uno = textoComisiones(pendientes, 'lucas');
  assert.match(uno.texto, /^Le debes a Lucas Díaz: \$18\.000/);
  assert.equal(textoComisiones(pendientes, 'Pedro').cantidad, 0);
  assert.equal(textoComisiones([]).texto, 'No hay comisiones pendientes: está todo pagado.');
});
