// Tests de la pantalla dividida: qué se puede abrir al costado y con qué ancho.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { rutaDividible, anchoPanel, ANCHO_MINIMO, PRINCIPAL_MINIMO } from '../src/lib/dividir.js';
import { RUTAS_PANEL } from '../src/lib/pantallasPanel.mjs';

test('solo las pantallas del panel van al costado', () => {
  assert.ok(rutaDividible('/turnos'));
  assert.ok(rutaDividible('/cobros?ver=fiado'));
  for (const no of ['/login', '/reservar/abc', '//otro.sitio/turnos', 'https://otro.sitio', '', null]) assert.equal(rutaDividible(no), false, String(no));
});

test('cada ruta de la lista es una pantalla que existe', () => {
  for (const r of RUTAS_PANEL) assert.ok(existsSync(new URL(`../src/app/(negocio)/${r}`, import.meta.url)), r);
});

test('el ancho deja usables los dos lados', () => {
  assert.equal(anchoPanel(0.44, ANCHO_MINIMO + PRINCIPAL_MINIMO - 1), 0);
  assert.equal(anchoPanel(0.1, 1200), ANCHO_MINIMO);
  assert.equal(anchoPanel(0.9, 1200), 1200 - PRINCIPAL_MINIMO);
  assert.equal(anchoPanel(0.5, 1200), 600);
});
