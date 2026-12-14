// Gráfico de caja: por día hasta 45 días, por semana en rangos largos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serieCaja } from '../src/lib/serieCaja.js';

const dias = (n, valor = 100) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(2026, 8, 1 + i, 12);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { etiqueta: iso, valor };
  });

test('30 días: una columna por día y promedio diario', () => {
  const r = serieCaja(dias(30));
  assert.equal(r.semanal, false);
  assert.equal(r.serie.length, 30);
  assert.equal(r.promedio, 100);
});

test('90 días: 13 semanas, la última termina en el último día', () => {
  const datos = dias(90);
  const r = serieCaja(datos);
  assert.equal(r.semanal, true);
  assert.equal(r.serie.length, 13);
  assert.equal(r.serie.at(-1).hasta, datos.at(-1).etiqueta);
  assert.equal(r.serie.at(-1).valor, 700);
  assert.equal(r.serie[0].dias, 6); // 90 = 12 semanas + 6 días
  assert.equal(r.total, 9000);
  assert.equal(r.promedio, 700); // promedio de una semana completa
});
