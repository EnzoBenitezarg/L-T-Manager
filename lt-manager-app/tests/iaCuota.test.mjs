import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mesActual,
  puedeConsultarIA,
  patchConsultaIA,
  mensajeCuotaAgotada,
} from '../src/lib/iaCuota.js';

const junio = new Date('2026-06-15T12:00:00');

test('mesActual usa el mes local', () => {
  assert.equal(mesActual(junio), '2026-06');
  assert.equal(mesActual(new Date('2026-01-02T00:00:00')), '2026-01');
});

test('cuenta nueva arranca en cero y permite', () => {
  const r = puedeConsultarIA('STARTER', { iaMes: null, iaConsultasMes: 0 }, junio);
  assert.equal(r.permitido, true);
  assert.equal(r.usadas, 0);
  assert.equal(r.limite, 500);
  assert.equal(r.restantes, 500);
});

test('al llegar al límite no permite', () => {
  const r = puedeConsultarIA('STARTER', { iaMes: '2026-06', iaConsultasMes: 500 }, junio);
  assert.equal(r.permitido, false);
  assert.equal(r.restantes, 0);
});

test('cambia el mes y el contador se reinicia', () => {
  const r = puedeConsultarIA('STARTER', { iaMes: '2026-05', iaConsultasMes: 500 }, junio);
  assert.equal(r.permitido, true);
  assert.equal(r.usadas, 0);
});

test('patchConsultaIA suma uno y fija el mes', () => {
  assert.deepEqual(patchConsultaIA({ iaMes: '2026-06', iaConsultasMes: 7 }, junio), {
    iaConsultasMes: 8,
    iaMes: '2026-06',
  });
  assert.deepEqual(patchConsultaIA({ iaMes: '2026-05', iaConsultasMes: 399 }, junio), {
    iaConsultasMes: 1,
    iaMes: '2026-06',
  });
});

test('el límite depende del plan', () => {
  assert.equal(puedeConsultarIA('PYME', {}, junio).limite, 2000);
  assert.equal(puedeConsultarIA('EMPRESA', {}, junio).limite, 8000);
});

test('mensajeCuotaAgotada formatea el número', () => {
  assert.match(mensajeCuotaAgotada(1500), /1\.500 consultas/);
});
