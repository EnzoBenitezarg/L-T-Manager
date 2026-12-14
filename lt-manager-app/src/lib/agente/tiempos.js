// Funciones puras de Milo sobre horas y esperas. Sin base ni alias: se testean solas.

const dos = (n) => String(n).padStart(2, '0');

const HORA = /^([01]?\d|2[0-3])[:.]?([0-5]\d)?$/;

/** "9", "9:30", "14.00" a "09:30"; null si no es una hora. */
export function leerHora(valor) {
  const m = HORA.exec(String(valor ?? '').trim().replace(/\s*(hs?|horas?)$/i, ''));
  if (!m) return null;
  return `${dos(m[1])}:${m[2] || '00'}`;
}


/** Cuántos segundos pide Gemini que se espere tras un 429 (viene en el cuerpo). */
export function esperaPedida(cuerpo) {
  const m = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(String(cuerpo || ''));
  return m ? Number(m[1]) : null;
}

/** Orden en que se prueban: primero los que no están enfriándose. */
export function ordenarModelos(modelos, enfriando, ahora = Date.now()) {
  const libres = modelos.filter((m) => !(enfriando.get(m) > ahora));
  if (libres.length) return libres;
  // Todos enfriándose: se prueba igual el que se libera antes.
  return [...modelos].sort((a, b) => (enfriando.get(a) || 0) - (enfriando.get(b) || 0)).slice(0, 1);
}

