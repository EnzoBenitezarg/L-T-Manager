import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clasificarPeticion, crearProcesador, huellaDe, normalizar, nivelDeLinea, rutaGenerica } from '../scripts/depurar-lib.mjs';

function armar() {
  const bloques = [];
  const info = [];
  const p = crearProcesador({ alBloque: (b) => bloques.push(b), alInfo: (l) => info.push(l), esperaMs: 5 });
  return { p, bloques, info };
}

test('normalizar: la misma falla con otra hora o duración da la misma huella', () => {
  assert.equal(normalizar('Error 12:01:02 tardó 340ms id 9f8e7d6c5b4a'), normalizar('Error 18:44:59 tardó 12ms id 1a2b3c4d5e6f'));
});

test('rutaGenerica: saca ids y query', () => {
  assert.equal(rutaGenerica('/clientes/123?x=1'), '/clientes/:id');
  assert.equal(rutaGenerica('/api/turnos'), '/api/turnos');
  assert.equal(rutaGenerica('/zz-prueba-runtime'), '/zz-prueba-runtime');
  assert.equal(rutaGenerica('/t/cm1abc23def456ghi789'), '/t/:id');
});

test('un error con su stack es UN bloque', () => {
  const { p, bloques } = armar();
  p.linea('[clientes] TypeError: x is not a function', 'stderr');
  p.linea('    at foo (src/a.js:10:5)', 'stderr');
  p.linea('    at bar (src/b.js:2:1)', 'stderr');
  p.cerrar();
  assert.equal(bloques.length, 1);
  assert.equal(bloques[0].nivel, 'error');
  assert.equal(bloques[0].lineas.length, 3);
});

test('dos errores seguidos son dos bloques, y el mismo error repetido tiene la misma huella', () => {
  const { p, bloques } = armar();
  for (const n of [1, 2, 3]) {
    p.linea(`TypeError: boom ${n}0000`, 'stderr');
    p.linea('    at foo (src/a.js:10:5)', 'stderr');
    p.cerrar();
  }
  p.linea('Error: otra cosa', 'stderr');
  p.cerrar();
  assert.equal(bloques.length, 4);
  const huellas = new Set(bloques.map(huellaDe));
  assert.equal(huellas.size, 2);
});

test('las peticiones: 500 es error, 404 de una ruta real es aviso, lo demás se ignora', () => {
  const { p, bloques, info } = armar();
  p.linea(' GET /api/clientes 500 in 120ms', 'stdout');
  p.linea(' GET /cosa-rara 404 in 10ms', 'stdout');
  p.linea(' GET /favicon.ico 404 in 4ms', 'stdout');
  p.linea(' GET /dashboard 200 in 80ms', 'stdout');
  assert.deepEqual(bloques.map((b) => [b.nivel, b.lineas[0]]), [
    ['error', 'Respuesta 500 en GET /api/clientes'],
    ['aviso', 'No existe: GET /cosa-rara (404)'],
  ]);
  assert.equal(info.length, 0);
});

test('lo del navegador llega como bloque de origen navegador', () => {
  const { p, bloques } = armar();
  p.linea('[browser] Uncaught ReferenceError: foo is not defined (app/x.jsx:8:17)', 'stdout');
  p.cerrar();
  assert.equal(bloques[0].origen, 'navegador');
  assert.equal(bloques[0].nivel, 'error');
});

test('líneas normales se muestran y el ruido no', () => {
  const { p, info, bloques } = armar();
  p.linea(' ✓ Ready in 2.1s', 'stdout');
  p.linea(' ○ Compiling /dashboard ...', 'stdout');
  p.linea('', 'stdout');
  assert.equal(bloques.length, 0);
  assert.deepEqual(info, [' ✓ Ready in 2.1s']);
});

test('avisos de Node no son errores', () => {
  assert.equal(nivelDeLinea('(node:1234) [DEP0040] DeprecationWarning: x', 'stderr'), 'aviso');
  assert.equal(nivelDeLinea(' ⚠ algo', 'stdout'), 'aviso');
});

test('clasificarPeticion lee método, ruta y estado', () => {
  assert.deepEqual(clasificarPeticion(' POST /api/x 201 in 5ms'), { metodo: 'POST', ruta: '/api/x', estado: 201 });
  assert.equal(clasificarPeticion('hola'), null);
});

test('si entre un error y su stack se cuela una línea del otro flujo, el bloque no se corta', () => {
  const { p, bloques } = armar();
  p.linea('[clientes] TypeError: boom', 'stderr');
  p.linea(' ✓ Compiled in 12ms', 'stdout');
  p.linea('    at fn (src/a.js:1:1)', 'stderr');
  p.cerrar();
  assert.equal(bloques.length, 1);
  assert.equal(bloques[0].lineas.length, 2);
});

test('"⨯ ruta" y el "Error: ..." que sigue son un solo bloque', () => {
  const { p, bloques } = armar();
  p.linea(' ⨯ ./src/app/x/page.js:2:19', 'stderr');
  p.linea('Error: Expected corresponding JSX closing tag', 'stderr');
  p.linea('  > 2 |   return <p>hola</div>;', 'stderr');
  p.cerrar();
  assert.equal(bloques.length, 1);
  assert.equal(bloques[0].lineas.length, 3);
});
