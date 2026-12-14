// Lógica pura del depurador (sin procesos ni archivos): clasifica las líneas que
// escribe `next dev` y arma "bloques" de error para mostrar cada uno UNA sola vez.
// La usa scripts/depurar.mjs y la prueban tests/depurar.test.mjs.

const ANSI = /\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07]*\x07/g;

export const sinColor = (s) => String(s).replace(ANSI, '');

// Lo que cambia entre dos veces del mismo error (horas, duraciones, ids) se borra,
// para que cuente como el mismo error.
export function normalizar(texto) {
  return sinColor(texto)
    .replace(/\d{1,2}:\d{2}:\d{2}(?:[.,]\d+)?/g, 'T')
    .replace(/\b\d+(?:\.\d+)?\s?(?:ms|µs|s)\b/g, 'D')
    .replace(/\b[0-9a-f]{8,}\b/gi, 'H')
    .replace(/\b\d{5,}\b/g, 'N')
    .replace(/\s+/g, ' ')
    .trim();
}

// /clientes/123?x=1 -> /clientes/:id
export function rutaGenerica(ruta) {
  return String(ruta)
    .split(/[?#]/)[0]
    .split('/')
    .map((seg) => (/^\d+$/.test(seg) || /^(?=.*\d)[0-9a-zA-Z_-]{16,}$/.test(seg) ? ':id' : seg))
    .join('/');
}

const PETICION = /^\s*(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(\S+)\s+(\d{3})\b/;
const RUTAS_IGNORADAS = /^\/(favicon|apple-touch|\.well-known|_next|__nextjs|robots|sitemap|manifest|rive|icon)/;

export function clasificarPeticion(linea) {
  const m = PETICION.exec(sinColor(linea));
  return m ? { metodo: m[1], ruta: m[2], estado: Number(m[3]) } : null;
}

const AVISO = /^\s*⚠|^\s*warn(?:ing)?\b|\bwarn(?:ing)?:|DeprecationWarning|ExperimentalWarning|\[DEP\d+\]/i;
const ERROR_FUERTE =
  /⨯|✖|^\s*×|Failed to compile|Build Error|Runtime Error|Module not found|Cannot find module|Parsing ecmascript source code failed|Unhandled|Uncaught|uncaughtException|\b(?:EADDRINUSE|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|EACCES|EPERM)\b|^\s{0,3}[A-Za-z]*(?:Error|Exception)\b/;
// Línea que abre un bloque nuevo aunque haya otro abierto.
const INICIO = /^\s{0,3}(?:⨯|✖|×|⚠|\[browser\]|\[[\w .-]+\]\s|Unhandled|Uncaught|\(node:\d+\)|[A-Za-z]*(?:Error|Exception)\b)/;
const NORMAL = /^\s*(?:✓|○|◐|●|◑|◒|◓)/;

// 'error' | 'aviso' | null (null = línea común, no abre bloque)
export function nivelDeLinea(linea, stream = 'stdout') {
  const l = sinColor(linea);
  if (!l.trim()) return null;
  if (/^\s*\[browser\]/.test(l)) {
    if (/error|⨯|uncaught|unhandled|failed/i.test(l)) return 'error';
    return 'aviso';
  }
  if (AVISO.test(l)) return 'aviso';
  if (ERROR_FUERTE.test(l)) return 'error';
  if (stream === 'stderr' && !NORMAL.test(l)) return INICIO.test(l) ? 'error' : null;
  return null;
}

// Líneas que no aportan nada y se esconden.
export function esRuido(linea) {
  const l = sinColor(linea);
  return !l.trim() || /^\s*[○◐●◑◒◓]\s*Compiling/.test(l) || /^\s*[├└│┌]/.test(l) && !/⨯/.test(l);
}

const hora = (d) => d.toLocaleTimeString('es-AR', { hour12: false });

export function crearProcesador({ alBloque, alInfo, verbose = false, esperaMs = 180 }) {
  // Un bloque abierto por flujo: stdout y stderr llegan entrelazados y no hay que
  // cortar el stack de un error porque entre medio se coló una línea del otro.
  const abiertos = { stdout: null, stderr: null };
  const timers = { stdout: null, stderr: null };

  const cerrarUno = (stream) => {
    clearTimeout(timers[stream]);
    const b = abiertos[stream];
    abiertos[stream] = null;
    if (b) alBloque({ ...b, hora: hora(b.cuando) });
  };
  const cerrar = () => {
    cerrarUno('stderr');
    cerrarUno('stdout');
  };
  const armar = (stream) => {
    clearTimeout(timers[stream]);
    timers[stream] = setTimeout(() => cerrarUno(stream), esperaMs);
  };

  const abrir = (nivel, linea, stream) => {
    abiertos[stream] = {
      nivel,
      stream,
      origen: /^\s*\[browser\]/.test(linea) ? 'navegador' : 'servidor',
      cuando: new Date(),
      lineas: [linea.replace(/\s+$/, '')],
    };
    armar(stream);
  };

  const sigue = (linea, stream) => {
    const bloque = abiertos[stream];
    if (!bloque) return false;
    const esMismoError = bloque.lineas.length <= 2 && /^⨯/.test(bloque.lineas[0].trim()) && /^\s{0,3}[A-Za-z]*Error\b/.test(linea);
    if (clasificarPeticion(linea) || NORMAL.test(linea) || (INICIO.test(linea) && !esMismoError)) return false;
    if (stream === 'stdout' && !/^\s|^at /.test(linea)) return false;
    if (bloque.lineas.length < 120) bloque.lineas.push(linea.replace(/\s+$/, '')); // el exceso se corta
    armar(stream);
    return true;
  };

  const suelto = (nivel, lineas, stream) => {
    const cuando = new Date();
    alBloque({ nivel, origen: 'petición', cuando, hora: hora(cuando), stream, lineas });
  };

  const linea = (cruda, stream = 'stdout') => {
    const l = sinColor(cruda).replace(/\r$/, '');
    if (sigue(l, stream)) return;
    cerrarUno(stream);

    const p = clasificarPeticion(l);
    if (p) {
      const ruta = rutaGenerica(p.ruta);
      if (p.estado >= 500) suelto('error', [`Respuesta ${p.estado} en ${p.metodo} ${ruta}`], stream);
      else if (p.estado === 404 && !RUTAS_IGNORADAS.test(ruta)) suelto('aviso', [`No existe: ${p.metodo} ${ruta} (404)`], stream);
      else if (verbose) alInfo(l);
      return;
    }

    const nivel = nivelDeLinea(l, stream);
    if (nivel) return abrir(nivel, l, stream);
    if (!esRuido(l)) alInfo(l);
  };

  return { linea, cerrar };
}

// Una huella por error: dos veces el mismo error dan la misma huella.
export function huellaDe(bloque) {
  const util = bloque.lineas.filter((l) => l.trim()).slice(0, 3).join(' ');
  return `${bloque.origen}|${bloque.nivel}|${normalizar(util)}`;
}

export function tituloDe(bloque) {
  const primera = bloque.lineas.find((l) => l.trim()) || '(sin texto)';
  return sinColor(primera).trim().replace(/^\[browser\]\s*/, '').slice(0, 180);
}
