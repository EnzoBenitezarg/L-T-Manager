#!/usr/bin/env node
// Prende B&T Manager en desarrollo y junta TODOS los errores en un solo lugar.
//
// Pensado para una persona y para una IA: cualquier error (del servidor, del
// navegador, de compilación, de la base, de una ruta que responde 500) aparece UNA
// vez en pantalla, aunque se repita mil veces, y queda guardado en .debug/.
//
//   abrir-bt-manager.bat                 prende, abre el navegador y muestra errores
//   abrir-bt-manager.bat --revisar       lint + visita las rutas, informa y se apaga
//   abrir-bt-manager.bat --sin-navegador no abre el navegador
//   abrir-bt-manager.bat --verbose       muestra también cada petición correcta
//   abrir-bt-manager.bat --puerto=3001
//
// Variable DEPURAR_SERVIDOR=ruta.mjs: usa ese script en lugar de `next dev` (para probar este archivo).

import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, createWriteStream, existsSync, mkdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import net from 'node:net';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearProcesador, huellaDe, normalizar, tituloDe } from './depurar-lib.mjs';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const DEBUG = join(APP, '.debug');
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const PUERTO = Number((args.find((a) => a.startsWith('--puerto=')) || '').split('=')[1]) || Number(process.env.PORT) || 3000;
const URL_BASE = `http://localhost:${PUERTO}`;
const REVISAR = flag('--revisar');
const EXTRA = args.filter((a) => a.startsWith('--ruta=')).map((a) => a.slice(7)).filter((r) => r.startsWith('/'));
const RUTAS = ['/', '/login', '/registro', '/reservar', '/dashboard', '/robots.txt', '/sitemap.xml', ...EXTRA];

// ─── Colores (solo si hay una terminal de verdad) ─────────────────────────────
const color = process.stdout.isTTY && !process.env.NO_COLOR;
const pintar = (n) => (s) => (color ? `\x1b[${n}m${s}\x1b[0m` : String(s));
const rojo = pintar('31'), amarillo = pintar('33'), verde = pintar('32'), gris = pintar('90'), negrita = pintar('1'), cian = pintar('36');
const decir = (s = '') => process.stdout.write(`${s}\n`);
const rel = (p) => relative(process.cwd(), p) || p;

// ─── Estado ──────────────────────────────────────────────────────────────────
const errores = new Map(); // huella -> registro
const inicio = new Date();
let hijo = null;
let saliendo = false;
let nRegistro = 0;
const vistas = new Set(); // líneas informativas ya mostradas
let jsonPendiente = null;

const ahoraISO = () => new Date().toISOString();

function titulo() {
  if (!process.stdout.isTTY) return;
  const todos = [...errores.values()];
  const e = todos.filter((x) => x.nivel === 'error').length;
  const rep = todos.filter((x) => x.veces > 1).length;
  const txt = e ? `B&T Manager - ${e} error${e === 1 ? '' : 'es'}${rep ? ` (${rep} se repite${rep === 1 ? '' : 'n'})` : ''}` : 'B&T Manager';
  process.stdout.write(`\x1b]0;${txt}\x07`);
}

function guardarJson() {
  clearTimeout(jsonPendiente);
  jsonPendiente = setTimeout(() => {
    const lista = [...errores.values()].map(({ huella, ...r }) => r);
    const dato = {
      iniciado: inicio.toISOString(),
      actualizado: ahoraISO(),
      url: URL_BASE,
      pid_servidor: hijo?.pid ?? null,
      errores: lista.filter((x) => x.nivel === 'error').length,
      avisos: lista.filter((x) => x.nivel === 'aviso').length,
      lista,
    };
    try { writeFileSync(join(DEBUG, 'errores.json'), JSON.stringify(dato, null, 2)); } catch { /* disco lleno o bloqueado: no es motivo para caerse */ }
  }, 400);
}

// Devuelve true si es un error nuevo (se muestra), false si ya se había visto.
function registrar(bloque) {
  const huella = huellaDe(bloque);
  const previo = errores.get(huella);
  if (previo) {
    previo.veces += 1;
    previo.ultima = ahoraISO();
    guardarJson();
    titulo();
    return false;
  }
  const reg = {
    id: ++nRegistro,
    nivel: bloque.nivel,
    origen: bloque.origen,
    titulo: tituloDe(bloque),
    veces: 1,
    primera: ahoraISO(),
    ultima: ahoraISO(),
    detalle: bloque.lineas.join('\n'),
    huella,
  };
  errores.set(huella, reg);

  try {
    appendFileSync(
      join(DEBUG, 'errores.log'),
      `[${new Date().toLocaleString('es-AR', { hour12: false })}] #${reg.id} ${bloque.nivel.toUpperCase()} · ${bloque.origen}\n${reg.detalle}\n${'-'.repeat(72)}\n`
    );
  } catch { /* idem */ }

  mostrar(reg, bloque);
  guardarJson();
  titulo();
  return true;
}

function mostrar(reg, bloque) {
  const esError = reg.nivel === 'error';
  const marca = esError ? rojo(' ✖ ERROR ') : amarillo(' ⚠ AVISO ');
  const lineas = bloque.lineas.filter((l, i) => i === 0 || l.trim());
  const MAX = 14;
  decir();
  decir(`${marca} ${gris(`${bloque.origen}${bloque.hora ? ` · ${bloque.hora}` : ''} · #${reg.id}`)}`);
  lineas.slice(0, MAX).forEach((l, i) => decir(`   ${i === 0 ? negrita(l.trim()) : gris(l.replace(/^\s{0,4}/, '  '))}`));
  if (lineas.length > MAX) decir(gris(`   … ${lineas.length - MAX} líneas más en ${rel(join(DEBUG, 'errores.log'))}`));
}

const proc = crearProcesador({
  verbose: flag('--verbose'),
  alBloque: registrar,
  alInfo: (linea) => {
    const firma = normalizar(linea);
    if (vistas.has(firma) && !flag('--verbose')) return;
    if (vistas.size > 800) vistas.clear();
    vistas.add(firma);
    decir(gris(`   ${linea.trim()}`));
  },
});

// ─── Resumen y salida ────────────────────────────────────────────────────────
function resumen() {
  const todos = [...errores.values()];
  const e = todos.filter((x) => x.nivel === 'error');
  const a = todos.filter((x) => x.nivel === 'aviso');
  decir();
  decir(negrita('Resumen'));
  if (!todos.length) {
    decir(verde('   Sin errores ni avisos.'));
    return 0;
  }
  for (const r of [...e, ...a]) {
    const tag = r.nivel === 'error' ? rojo('✖') : amarillo('⚠');
    decir(`   ${tag} #${r.id} ${r.titulo.slice(0, 90)} ${gris(`· ${r.origen}${r.veces > 1 ? ` · se repitió ${r.veces} veces` : ''}`)}`);
  }
  decir(gris(`   ${e.length} error${e.length === 1 ? '' : 'es'}, ${a.length} aviso${a.length === 1 ? '' : 's'}. Detalle: ${rel(join(DEBUG, 'errores.log'))} y errores.json`));
  return e.length;
}

function matarServidor() {
  if (!hijo || hijo.exitCode !== null) return;
  try {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(hijo.pid), '/T', '/F'], { stdio: 'ignore' });
    else hijo.kill('SIGTERM');
  } catch { /* ya estaba muerto */ }
}

function salir(codigo = 0) {
  if (saliendo) return;
  saliendo = true;
  proc.cerrar();
  const nErrores = resumen();
  clearTimeout(jsonPendiente);
  guardarJsonSync();
  matarServidor();
  process.exit(codigo || (REVISAR && nErrores ? 1 : 0));
}

function guardarJsonSync() {
  const lista = [...errores.values()].map(({ huella, ...r }) => r);
  try {
    writeFileSync(join(DEBUG, 'errores.json'), JSON.stringify({
      iniciado: inicio.toISOString(), actualizado: ahoraISO(), url: URL_BASE, pid_servidor: hijo?.pid ?? null,
      errores: lista.filter((x) => x.nivel === 'error').length, avisos: lista.filter((x) => x.nivel === 'aviso').length, lista,
    }, null, 2));
  } catch { /* idem */ }
}

// ─── Preparación ─────────────────────────────────────────────────────────────
function falla(mensaje, ayuda) {
  decir();
  decir(`${rojo(' ✖ ')} ${negrita(mensaje)}`);
  if (ayuda) decir(`   ${ayuda}`);
  process.exit(1);
}

function prepararCarpeta() {
  mkdirSync(DEBUG, { recursive: true });
  const rotar = (nombre, anterior, maxBytes = 0) => {
    const p = join(DEBUG, nombre);
    if (existsSync(p) && (!maxBytes || statSync(p).size > maxBytes)) renameSync(p, join(DEBUG, anterior));
  };
  rotar('servidor.log', 'servidor.anterior.log');
  rotar('errores.log', 'errores.anterior.log', 1_000_000);
  writeFileSync(join(DEBUG, 'LEEME.md'), [
    '# Carpeta de depuración (se genera sola, no se sube a git)',
    '',
    '- `errores.json`: errores y avisos ÚNICOS de esta sesión, con cuántas veces pasó cada uno. Empezá por acá.',
    '- `errores.log`: el detalle completo (stack trace) de cada error, en orden de aparición. Se agrega, no se pisa.',
    '- `servidor.log`: todo lo que escribió el servidor en esta sesión. `servidor.anterior.log` es el de la sesión previa.',
    '',
    'Comandos (desde la raíz del repo):',
    '- `abrir-bt-manager.bat` prende el servidor, abre el navegador y muestra cada error una sola vez.',
    '- `abrir-bt-manager.bat --revisar` corre el lint, visita las rutas públicas, imprime el informe y se apaga (código 1 si hubo errores).',
    '- `abrir-bt-manager.bat --sin-navegador` prende sin abrir el navegador.',
    '',
  ].join('\n'));
}

function verificarRequisitos() {
  if (!existsSync(join(APP, 'node_modules'))) {
    falla('Faltan las dependencias.', `Abrí una terminal en ${rel(APP)} y corré: npm install`);
  }
  if (!process.env.DEPURAR_SERVIDOR && !existsSync(join(APP, 'node_modules', 'next', 'dist', 'bin', 'next'))) {
    falla('No encuentro Next.js dentro de node_modules.', 'Corré npm install en lt-manager-app.');
  }
  if (!existsSync(join(APP, '.env')) && !existsSync(join(APP, '.env.local'))) {
    decir(amarillo(' ⚠ No encuentro el archivo .env: sin él la base de datos y el login pueden fallar.'));
  }
}

const responde = (url, ms) =>
  fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(ms) }).then(() => true, () => false);

const puertoLibre = (puerto) =>
  new Promise((ok) => {
    const s = net.createServer().once('error', () => ok(false)).once('listening', () => s.close(() => ok(true)));
    s.listen(puerto);
  });

function abrirNavegador() {
  spawn('cmd', ['/c', 'start', '', URL_BASE], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}

// ─── Servidor ────────────────────────────────────────────────────────────────
function arrancar() {
  const personalizado = process.env.DEPURAR_SERVIDOR;
  const bin = personalizado || join(APP, 'node_modules', 'next', 'dist', 'bin', 'next');
  const argv = personalizado ? ['--port', String(PUERTO)] : ['dev', '--port', String(PUERTO)];
  const log = createWriteStream(join(DEBUG, 'servidor.log'), { flags: 'w' });

  hijo = spawn(process.execPath, [bin, ...argv], {
    cwd: APP,
    env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  hijo.on('error', (e) => falla('No pude iniciar el servidor.', e.message));

  for (const stream of ['stdout', 'stderr']) {
    createInterface({ input: hijo[stream], crlfDelay: Infinity }).on('line', (l) => {
      log.write(`${stream === 'stderr' ? '[err] ' : ''}${l}\n`);
      proc.linea(l, stream);
    });
  }

  hijo.on('exit', (codigo) => {
    if (saliendo) return;
    proc.cerrar();
    decir();
    decir(`${rojo(' ✖ ')} ${negrita(`El servidor se detuvo (código ${codigo ?? '?'}).`)} ${gris('Si no lo cerraste vos, el error está arriba.')}`);
    salir(codigo || 1);
  });
}

async function esperarListo() {
  const t0 = Date.now();
  while (Date.now() - t0 < 180_000) {
    if (await responde(`${URL_BASE}/`, 120_000)) return (Date.now() - t0) / 1000;
    await new Promise((r) => setTimeout(r, 600));
  }
  return null;
}

// ─── Revisión (--revisar) ────────────────────────────────────────────────────
function revisarLint() {
  const eslint = join(APP, 'node_modules', 'eslint', 'bin', 'eslint.js');
  if (!existsSync(eslint)) return decir(gris('   (eslint no está instalado: me salto el lint)'));
  decir(negrita('Lint') + gris('  (puede tardar un minuto)'));
  const r = spawnSync(process.execPath, [eslint, 'src', '-f', 'json'], { cwd: APP, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  let datos = [];
  try { datos = JSON.parse(r.stdout); } catch {
    registrar({ nivel: 'error', origen: 'lint', hora: '', lineas: [`El lint no pudo correr: ${(r.stderr || r.stdout || '').slice(0, 300)}`] });
    return;
  }
  let avisos = 0;
  for (const f of datos) {
    for (const m of f.messages) {
      if (m.severity === 2) {
        registrar({ nivel: 'error', origen: 'lint', hora: '', lineas: [`${m.message} (${m.ruleId || 'sin regla'})`, `  en ${rel(f.filePath)}:${m.line}:${m.column}`] });
      } else avisos += 1;
    }
  }
  decir(gris(`   ${avisos} aviso${avisos === 1 ? '' : 's'} de lint sin importancia (no se listan).`));
}

async function revisarRutas() {
  decir();
  decir(negrita('Rutas'));
  for (const ruta of RUTAS) {
    const t0 = Date.now();
    let estado = 'sin respuesta';
    try {
      const res = await fetch(URL_BASE + ruta, { redirect: 'manual', signal: AbortSignal.timeout(150_000) });
      estado = res.status;
    } catch (e) { estado = `falló: ${e.cause?.code || e.message}`; }
    const seg = ((Date.now() - t0) / 1000).toFixed(1);
    const mal = typeof estado !== 'number' || estado >= 500;
    const flojo = estado === 404;
    decir(`   ${mal ? rojo('✖') : flojo ? amarillo('⚠') : verde('✔')} ${String(estado).padEnd(8)} ${ruta.padEnd(14)} ${gris(`${seg} s`)}`);
    if (typeof estado !== 'number') {
      registrar({ nivel: 'error', origen: 'petición', hora: '', lineas: [`${ruta}: ${estado}`] });
    }
  }
}

// ─── Principal ───────────────────────────────────────────────────────────────
function ayuda() {
  decir(`
B&T Manager - lanzador con registro de errores

  abrir-bt-manager.bat                  prende, abre el navegador y muestra cada error una vez
  abrir-bt-manager.bat --revisar        lint + visita las rutas, informa y se apaga (exit 1 si hay errores)
  abrir-bt-manager.bat --sin-navegador  no abre el navegador
  abrir-bt-manager.bat --ruta=/clientes suma una ruta a la revisión (se puede repetir)
  abrir-bt-manager.bat --verbose        muestra también cada petición correcta
  abrir-bt-manager.bat --puerto=3001    otro puerto

Los registros quedan en lt-manager-app\\.debug\\ (errores.json, errores.log, servidor.log).`);
}

async function main() {
  if (flag('--ayuda') || flag('--help') || flag('-h')) return ayuda();

  decir();
  decir(` ${negrita('B&T Manager')} ${gris('· modo desarrollo con registro de errores')}`);
  verificarRequisitos();
  prepararCarpeta();

  for (const s of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(s, () => salir(0));
  process.on('exit', matarServidor);
  process.on('uncaughtException', (e) => { decir(rojo(` ✖ Falló el depurador: ${e.stack || e}`)); salir(1); });

  if (await responde(`${URL_BASE}/`, 4000)) {
    decir(` ${verde('✔')} Ya estaba prendido en ${cian(URL_BASE)}.`);
    if (REVISAR) {
      decir(gris('   No lo arranqué yo, así que no veo sus errores: solo reviso las rutas.'));
      revisarLint();
      await revisarRutas();
      return salir(0);
    }
    if (!flag('--sin-navegador')) abrirNavegador();
    decir(gris('   Para ver sus errores acá, cerralo y abrí este archivo de nuevo.'));
    return process.exit(0);
  }
  if (!(await puertoLibre(PUERTO))) {
    falla(`El puerto ${PUERTO} está ocupado por otro programa.`, `Cerralo, o usá otro puerto: abrir-bt-manager.bat --puerto=${PUERTO + 1}`);
  }

  decir(gris('   Prendiendo el servidor. La primera vez tarda unos segundos…'));
  arrancar();
  const seg = await esperarListo();
  if (seg === null) {
    proc.cerrar();
    registrar({ nivel: 'error', origen: 'servidor', hora: '', lineas: ['El servidor no respondió en 3 minutos.'] });
    return salir(1);
  }

  decir();
  decir(` ${verde('✔')} ${negrita('Listo')} en ${seg.toFixed(1)} s  ${cian(URL_BASE)}`);
  decir(gris(`   Cada error se muestra una sola vez. Registro: ${rel(DEBUG)}\\errores.json`));
  decir(gris('   Para apagarlo: Ctrl+C o cerrá esta ventana.'));

  if (REVISAR) {
    revisarLint();
    await revisarRutas();
    await new Promise((r) => setTimeout(r, 2500)); // deja que lleguen los últimos logs
    return salir(0);
  }
  if (!flag('--sin-navegador')) abrirNavegador();
  titulo();
}

main();
