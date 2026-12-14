// Validación de los pasos que devuelve el modelo. Puro: sin Next, sin DOM.
// Vive acá para poder testearlo y para que la ruta quede delgada.

export const MAX_PASOS = 8;
export const MAX_ACCIONES = 20;

export function limpiarTexto(valor, max = 80) {
  return String(valor || '').trim().slice(0, max);
}

export function extraerJson(texto) {
  if (typeof texto !== 'string') return null;
  const inicio = texto.indexOf('{');
  const fin = texto.lastIndexOf('}');
  if (inicio === -1 || fin === -1 || fin < inicio) return null;
  try {
    return JSON.parse(texto.slice(inicio, fin + 1));
  } catch {
    return null;
  }
}

// Rescata el campo "decir" de un JSON que llegó cortado o mal formado, para no
// mostrarle al usuario el objeto crudo.
export function rescatarDecir(texto) {
  const m = /"decir"\s*:\s*"((?:[^"\\]|\\.)*)/.exec(String(texto || ''));
  if (!m) return null;
  const limpio = m[1].replace(/\\$/, '').replace(/\\n/g, ' ').replace(/\\(["\\/])/g, '$1').trim();
  return limpio || null;
}

// Forma de las acciones que propone el modelo: { tool, args }. Si el contenido
// es válido lo decide iaHerramientas contra la base; acá solo se descarta basura.
export function validarAcciones(acciones) {
  if (!Array.isArray(acciones)) return [];
  return acciones
    .filter(
      (a) =>
        a && typeof a.tool === 'string' && a.args && typeof a.args === 'object' && !Array.isArray(a.args)
    )
    .slice(0, MAX_ACCIONES)
    .map(({ tool, args }) => ({ tool, args }));
}

// ¿El texto da por preparado algo? Sirve para no dejar esa frase en pantalla
// cuando no hay ninguna tarjeta para aprobar.
export function dicePreparado(texto) {
  return /^(ya )?(prepar[eé]|dej[eé] (listo|lista|prepar)|anot[eé]|cargu[eé]|agend[eé]|cobr[eé]|vend[ií])(?![\p{L}])/iu.test(
    String(texto || '').trim()
  );
}

// Filtra los pasos contra el catálogo de señuelos de la pantalla.
// Todo lo que no existe en la pantalla se descarta: el modelo no puede inventar controles.
export function validarPasos(pasos, ids) {
  if (!Array.isArray(pasos)) return [];
  const limpios = [];

  for (const paso of pasos.slice(0, MAX_PASOS)) {
    if (!paso || typeof paso !== 'object') continue;
    const tipo = paso.tipo;

    if (tipo === 'decir') {
      const texto = limpiarTexto(paso.texto, 220);
      if (texto) limpios.push({ tipo: 'decir', texto });
      continue;
    }

    if (tipo === 'esperar') {
      limpios.push({ tipo: 'esperar', ms: Math.min(3000, Number(paso.ms) || 700) });
      continue;
    }

    if (tipo === 'ir' || tipo === 'tocar' || tipo === 'resaltar') {
      const senuelo = String(paso.senuelo || '');
      if (!ids.has(senuelo)) continue;
      const limpio = { tipo, senuelo };
      if (paso.decir) limpio.decir = limpiarTexto(paso.decir, 220);
      limpios.push(limpio);
    }
  }

  return limpios;
}
