import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RUBROS_INFO,
  RUBROS_PARA_ALTA,
  CATEGORIAS_PARA_ALTA,
  enPausa,
  rubrosParaElegir,
  rubroParaAlta,
  modulosDe,
} from '../src/lib/rubros.js';

test('los rubros en pausa no se ofrecen al dar de alta', () => {
  for (const key of ['RESTAURANTE', 'DISTRIBUIDORA', 'ODONTOLOGIA', 'INMOBILIARIA']) {
    assert.equal(enPausa(key), true, key);
    assert.equal(RUBROS_PARA_ALTA.some((r) => r.key === key), false, key);
  }
  assert.ok(RUBROS_PARA_ALTA.length < RUBROS_INFO.length);
});

test('barberías y estéticas siguen primero en la lista', () => {
  const belleza = rubrosParaElegir('belleza').map((r) => r.key);
  assert.deepEqual(belleza.slice(0, 3), ['BARBERIA', 'PELUQUERIA', 'ESTETICA']);
});

test('ninguna categoría queda vacía al dar de alta', () => {
  for (const c of CATEGORIAS_PARA_ALTA) assert.ok(rubrosParaElegir(c.key).length > 0, c.key);
});

test('un rubro en pausa o inválido se da de alta como barbería', () => {
  assert.equal(rubroParaAlta('ESTETICA'), 'ESTETICA');
  assert.equal(rubroParaAlta('RESTAURANTE'), 'BARBERIA');
  assert.equal(rubroParaAlta('NO_EXISTE'), 'BARBERIA');
  assert.equal(rubroParaAlta(undefined), 'BARBERIA');
});

test('un negocio que ya es de un rubro en pausa sigue teniendo su menú', () => {
  assert.ok(modulosDe('RESTAURANTE').includes('turnos'));
});
