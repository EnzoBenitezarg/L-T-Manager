// Pasos del registro según quién se registra. Lógica pura: la usa
// app/(auth)/registro/page.js y la prueba tests/registroPasos.test.mjs.
//
// Pasos posibles:
//   tipo       ¿cómo vas a usar B&T? (dueño, trabajador o cliente)
//   aviso      solo trabajador: si el dueño ya lo sumó, ya tiene cuenta
//   cuenta     nombre, email y contraseña (o Google)
//   negocio    solo dueño: nombre del local y rubro
//   confirmar  vuelta de Google sin negocio: aceptar términos y listo

export const TIPOS_REGISTRO = ['NEGOCIO', 'EMPLEADO', 'CLIENTE'];

// Clave de sessionStorage donde se recuerda la elección antes de ir a Google.
export const CLAVE_TIPO_GOOGLE = 'bt-registro-tipo';

export function tipoValido(tipo) {
  return TIPOS_REGISTRO.includes(tipo) ? tipo : null;
}

export function pasosPara(tipo, { google = false } = {}) {
  if (tipo === 'NEGOCIO') return google ? ['tipo', 'negocio'] : ['tipo', 'cuenta', 'negocio'];
  if (tipo === 'EMPLEADO') return google ? ['tipo', 'aviso', 'confirmar'] : ['tipo', 'aviso', 'cuenta'];
  if (tipo === 'CLIENTE') return google ? ['tipo', 'confirmar'] : ['tipo', 'cuenta'];
  return ['tipo'];
}

// Si ya sabemos el tipo (viene en el link o se eligió antes de ir a Google),
// se saltea la pregunta. Un trabajador siempre ve el aviso primero.
export function pasoInicial({ tipoLink, tipoGuardado, google = false } = {}) {
  const tipo = tipoValido(tipoLink) || (google ? tipoValido(tipoGuardado) : null);
  if (!tipo) return { tipo: null, paso: 'tipo' };
  return { tipo, paso: pasosPara(tipo, { google })[1] };
}

export function pasoSiguiente(pasos, actual) {
  const i = pasos.indexOf(actual);
  return i >= 0 && i < pasos.length - 1 ? pasos[i + 1] : null;
}

export function pasoAnterior(pasos, actual) {
  const i = pasos.indexOf(actual);
  return i > 0 ? pasos[i - 1] : null;
}

export function esUltimoPaso(pasos, actual) {
  return pasos[pasos.length - 1] === actual;
}

// "Paso 2 de 3" sin contar la pregunta inicial cuando el tipo vino resuelto.
export function progreso(pasos, actual) {
  return { numero: pasos.indexOf(actual) + 1, total: pasos.length };
}

// Busca rubros por nombre o descripción, sin importar tildes ni mayúsculas.
const normalizar = (t) =>
  String(t || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

export function filtrarRubros(rubros, texto) {
  const q = normalizar(texto);
  if (!q) return rubros;
  return rubros.filter((r) => normalizar(`${r.label} ${r.desc || ''}`).includes(q));
}
