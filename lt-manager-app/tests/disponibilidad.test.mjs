import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarReglas,
  tramosDelDia,
  textoTramos,
  minimoDelDia,
  libresDelDia, huecosDelDia,
  repartir,
  montoSenia,
  REGLAS_DEFAULT,
} from '../src/lib/disponibilidad.js';

const horas = (libres) => libres.map((l) => l.hora);
const lunes = [{ diaSemana: 1, abierto: true, apertura: '09:00', cierre: '12:00' }];

test('normalizarReglas: valores raros vuelven al default', () => {
  const r = normalizarReglas({ intervalo: 7, margen: -3, diasMax: 'mucho', pausas: { 1: { desde: '14:00', hasta: '13:00' } } });
  assert.equal(r.intervalo, REGLAS_DEFAULT.intervalo);
  assert.equal(r.margen, 0);
  assert.equal(r.diasMax, 30);
  assert.deepEqual(r.pausas, {});
  assert.equal(normalizarReglas(null).elegirProfesional, true);
});

test('tramosDelDia: corte al mediodía parte el día en dos', () => {
  const horarios = [{ diaSemana: 2, abierto: true, apertura: '09:00', cierre: '20:00' }];
  const reglas = normalizarReglas({ pausas: { 2: { desde: '13:00', hasta: '16:00' } } });
  const t = tramosDelDia(horarios, reglas, 2);
  assert.deepEqual(t, [[540, 780], [960, 1200]]);
  assert.equal(textoTramos(t), '09:00 a 13:00 y 16:00 a 20:00');
  assert.deepEqual(tramosDelDia(horarios, reglas, 3), [], 'día sin horario = cerrado');
  assert.deepEqual(tramosDelDia([], reglas, 3), [[540, 1200]], 'sin horarios cargados = 9 a 20');
});

test('libresDelDia: sin equipo, un turno ocupa a todos', () => {
  const libres = libresDelDia({ tramos: tramosDelDia(lunes, {}, 1), turnos: [{ ini: 600, fin: 630, profesionalId: null }], duracion: 30 });
  assert.deepEqual(horas(libres), ['09:00', '09:30', '10:30', '11:00', '11:30']);
});

test('libresDelDia: con dos profesionales, si uno está ocupado el otro atiende', () => {
  const libres = libresDelDia({
    tramos: [[600, 660]],
    turnos: [{ ini: 600, fin: 630, profesionalId: 1 }],
    profesionales: [1, 2],
    hayEquipo: true,
    duracion: 30,
  });
  assert.deepEqual(libres, [
    { hora: '10:00', profesionales: [2] },
    { hora: '10:30', profesionales: [1, 2] },
  ]);
  const soloUno = libresDelDia({ tramos: [[600, 660]], turnos: [{ ini: 600, fin: 630, profesionalId: 1 }], profesionales: [1, 2], hayEquipo: true, duracion: 30, profesionalId: 1 });
  assert.deepEqual(horas(soloUno), ['10:30']);
});

test('libresDelDia: ofrece el horario justo después de un turno (sin huecos muertos)', () => {
  const libres = libresDelDia({ tramos: [[600, 720]], turnos: [{ ini: 600, fin: 640, profesionalId: null }], duracion: 30 });
  assert.deepEqual(horas(libres), ['10:40', '11:00', '11:30']);
});

test('libresDelDia: el margen deja tiempo libre entre turnos', () => {
  const libres = libresDelDia({ tramos: [[600, 720]], turnos: [{ ini: 660, fin: 690, profesionalId: null }], duracion: 30, margen: 10 });
  assert.deepEqual(horas(libres), ['10:00']);
});

test('libresDelDia: respeta bloqueos, mínimo del día y equipo vacío', () => {
  assert.deepEqual(horas(libresDelDia({ tramos: [[540, 660]], bloqueos: [{ desde: 570, hasta: 600 }], duracion: 30 })), ['09:00', '10:00', '10:30']);
  assert.deepEqual(horas(libresDelDia({ tramos: [[540, 660]], duracion: 30, minimo: 601 })), ['10:30']);
  assert.deepEqual(libresDelDia({ tramos: [[540, 660]], duracion: 30, hayEquipo: true, profesionales: [] }), []);
  assert.deepEqual(libresDelDia({ tramos: [[540, 660]], duracion: 30, minimo: null }), []);
});

test('minimoDelDia: anticipación y días máximos', () => {
  const ahora = new Date(2026, 11, 11, 10, 15, 0); // jueves 11/12 10:15
  const reglas = normalizarReglas({ anticipacionMin: 120, diasMax: 7 });
  assert.equal(minimoDelDia('2026-12-11', ahora, reglas), 12 * 60 + 15);
  assert.equal(minimoDelDia('2026-12-12', ahora, reglas), 0);
  assert.equal(minimoDelDia('2026-12-10', ahora, reglas), null);
  assert.equal(minimoDelDia('2026-12-18', ahora, reglas), 0);
  assert.equal(minimoDelDia('2026-12-19', ahora, reglas), null);
  const tarde = new Date(2026, 11, 11, 23, 0, 0);
  assert.equal(minimoDelDia('2026-12-11', tarde, reglas), null, 'la anticipación pasa al día siguiente');
  assert.equal(minimoDelDia('2026-12-12', tarde, reglas), 60);
});

test('repartir: con "cualquiera" va al que tiene menos turnos', () => {
  assert.equal(repartir([1, 2], [{ profesionalId: 1 }, { profesionalId: 1 }, { profesionalId: 2 }]), 2);
  assert.equal(repartir([], []), null);
});

test('montoSenia: porcentaje redondeado a $100', () => {
  assert.equal(montoSenia(4500, normalizarReglas({ senia: { activa: true, porcentaje: 30 } })), 1400);
  assert.equal(montoSenia(4500, normalizarReglas({})), 0);
});

test('huecos: lo que queda entre turnos, bloqueos y la hora de ahora', () => {
  const tramos = [[540, 780], [960, 1200]];
  const turnos = [{ ini: 600, fin: 660 }, { ini: 660, fin: 690 }, { ini: 1185, fin: 1215 }];
  assert.deepEqual(huecosDelDia({ tramos, turnos, bloqueos: [{ desde: 960, hasta: 1020 }] }), [
    { desde: '09:00', hasta: '10:00' },
    { desde: '11:30', hasta: '13:00' },
    { desde: '17:00', hasta: '19:45' },
  ]);
  // 12:07 redondea a 12:15; un rato de menos de media hora no se ofrece.
  assert.equal(huecosDelDia({ tramos, turnos, minimo: 727 })[0].desde, '12:15');
  assert.deepEqual(huecosDelDia({ tramos: [[540, 560]], minimo: 0 }), []);
  assert.deepEqual(huecosDelDia({ tramos, minimo: null }), []);
});
