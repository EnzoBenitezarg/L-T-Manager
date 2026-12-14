// Preguntas comunes que se contestan con una consulta a la base, sin gastar IA.
// La parte de reconocer la pregunta es pura (se testea); la de contestar llama a
// consultas.js. Si no está seguro de qué le preguntan, devuelve null y decide el modelo.

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

export function normalizar(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[¿?¡!.,;:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Si pide hacer algo, no es una pregunta para contestar con datos:
// "cobrale a los que me deben" o "mandale un mensaje a los que no vienen".
const ORDEN =
  /\b(cobr\w*|mand\w*|anot\w*|agend\w*|carg\w*|vend\w*|recorda\w*|avis\w*|escrib\w*|prepar\w*|arm\w*|pon\w*|sub\w*|baj\w*|cambi\w*|borr\w*|cancel\w*|bloque\w*|reserv\w*|registr\w*|suma\w*|hace(le|me)|dale)\b/;

// Recortes que la respuesta rápida no sabe hacer: mejor que conteste la IA a dar
// el mes entero cuando preguntaron por una parte.
const RECORTE =
  /\b(primer[ao]?|segund[ao]|tercer[ao]?|cuart[ao]|ultim[ao]s? (semana|mes|meses|dias|\d+)|quincena|mitad|entre|desde|hasta|del \d+|comparad\w*|compar\w*|versus|vs|por (dia|semana|mes|empleado|profesional)|promedio)\b/;

const inicio = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
const mas = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

/** Día que nombra el texto (hoy, mañana, el viernes, 15/12). null si no nombra ninguno. */
export function diaNombrado(t, ahora = new Date()) {
  const hoy = inicio(ahora);
  if (/\bpasado manana\b/.test(t)) return mas(hoy, 2);
  if (/\bmanana\b/.test(t)) return mas(hoy, 1);
  if (/\bayer\b/.test(t)) return mas(hoy, -1);
  if (/\bhoy\b/.test(t)) return hoy;
  const fecha = /\b(\d{1,2})\/(\d{1,2})\b/.exec(t);
  if (fecha) {
    const d = new Date(hoy.getFullYear(), Number(fecha[2]) - 1, Number(fecha[1]));
    if (!Number.isNaN(d.getTime())) return d;
  }
  const i = DIAS.findIndex((d) => new RegExp(`\\b${d}\\b`).test(t));
  if (i >= 0) {
    const falta = (i - hoy.getDay() + 7) % 7;
    return mas(hoy, falta);
  }
  return null;
}

/** Período que nombra el texto: {desde, hasta, nombre}. null si no nombra ninguno. */
export function periodoNombrado(t, ahora = new Date()) {
  const hoy = inicio(ahora);
  if (/\b(este|el) mes pasado\b|\bmes anterior\b/.test(t)) {
    const desde = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
    return { desde, hasta: new Date(hoy.getFullYear(), hoy.getMonth(), 0), nombre: MESES[desde.getMonth()] };
  }
  if (/\b(este mes|el mes|del mes|en el mes)\b/.test(t)) {
    return { desde: new Date(hoy.getFullYear(), hoy.getMonth(), 1), hasta: hoy, nombre: 'este mes' };
  }
  if (/\bsemana pasada\b/.test(t)) {
    const lunes = mas(hoy, -((hoy.getDay() + 6) % 7) - 7);
    return { desde: lunes, hasta: mas(lunes, 6), nombre: 'la semana pasada' };
  }
  if (/\b(esta semana|la semana|en la semana)\b/.test(t)) {
    return { desde: mas(hoy, -((hoy.getDay() + 6) % 7)), hasta: hoy, nombre: 'esta semana' };
  }
  if (/\b(este ano|el ano|en el ano)\b/.test(t)) {
    return { desde: new Date(hoy.getFullYear(), 0, 1), hasta: hoy, nombre: 'este año' };
  }
  const m = MESES.findIndex((mes) => new RegExp(`\\b${mes}\\b`).test(t));
  if (m >= 0) {
    // "noviembre" es el último noviembre que ya empezó.
    const anio = m > hoy.getMonth() ? hoy.getFullYear() - 1 : hoy.getFullYear();
    const hasta = new Date(anio, m + 1, 0);
    return { desde: new Date(anio, m, 1), hasta: hasta > hoy ? hoy : hasta, nombre: MESES[m] };
  }
  if (/\bayer\b/.test(t)) return { desde: mas(hoy, -1), hasta: mas(hoy, -1), nombre: 'ayer' };
  if (/\bhoy\b/.test(t)) return { desde: hoy, hasta: hoy, nombre: 'hoy' };
  return null;
}

/**
 * Qué se pregunta. Devuelve { tipo, ...datos } o null.
 * `clientes` son los clientes que el texto nombra (de clientesNombrados).
 */
export function reconocerPregunta(mensaje, { ahora = new Date(), clientes = [] } = {}) {
  const t = normalizar(mensaje);
  if (!t || t.split(' ').length > 16) return null;
  // Comisiones: antes que ORDEN porque "¿cuánto cobró cada uno?" no es una orden.
  if (
    /\b(comision\w*|cuanto (le|les) debo a (los|las|mis) (chicos|chicas|barberos|empleados|profesionales)|cuanto (cobro|gano|hizo) cada (uno|una|barbero|profesional|empleado))\b/.test(t) &&
    !/\b(pagale|pagales|paga|cerra|cerrale|cerrales|liquida|liquidale)\b/.test(t)
  ) {
    return { tipo: 'comisiones' };
  }
  if (ORDEN.test(t) || RECORTE.test(t)) return null;

  if (/\b(quien(es)? (me )?deb\w*|cuanto me deben|(que|cuantos?) fiados?|lista de (deudas|fiados)|deudores)\b/.test(t)) {
    return { tipo: 'deudores' };
  }
  if (/\b(reponer|stock bajo|poco stock|sin stock|que me falta|que falta|se (me )?(acab|termin)\w*)\b/.test(t)) {
    return { tipo: 'stock' };
  }
  if (/\b(no (vienen|viene|vinieron|volvieron|vuelven)|dejaron de venir|perdidos|hace (mucho|tiempo) que no)\b/.test(t)) {
    const meses = /\b(\d+|un|dos|tres|cuatro|seis) mes(es)?\b/.exec(t);
    const dias = /\b(\d+) dias\b/.exec(t);
    const num = { un: 1, dos: 2, tres: 3, cuatro: 4, seis: 6 };
    const n = meses ? (num[meses[1]] || Number(meses[1])) * 30 : dias ? Number(dias[1]) : 60;
    return { tipo: 'inactivos', dias: n };
  }

  // Un cliente con nombre: "¿cuándo vino Ana?", "¿cuánto debe Juan?".
  const unCliente = clientes.length === 1 ? clientes[0] : null;
  if (unCliente && /\b(cuando vino|ultima vez|cuanto (debe|gasto)|debe algo|telefono|datos de|que se hace|viene seguido|cuantas veces|ficha)\b/.test(t)) {
    return { tipo: 'cliente', id: unCliente.id };
  }

  if (/\b(turnos?|agenda|quien(es)? viene\w*|citas?)\b/.test(t) && !/\b(como|donde)\b/.test(t)) {
    const dia = diaNombrado(t, ahora);
    if (dia) return { tipo: 'agenda', dia };
  }

  if (/\b(como (viene|va|vengo|voy|me fue|me va|estuvo|anduvo)|cuanto (facture|gane|entro|vendi|hice|cobre|saque|gaste)|facturacion|ganancia|resumen)\b/.test(t)) {
    const periodo = periodoNombrado(t, ahora);
    if (periodo) return { tipo: 'periodo', ...periodo };
    if (/\bcomo (viene|va)\b/.test(t)) return { tipo: 'periodo', ...periodoNombrado('este mes', ahora) };
  }
  return null;
}

// --- contestar ----------------------------------------------------------------------

/**
 * Contesta la pregunta reconocida. Devuelve { decir } o null si no aplica
 * (por ejemplo, un empleado preguntando por plata: eso no se le cuenta).
 */
// El texto de las consultas trae los ids para el modelo; a la persona no le sirven.
const sinIds = (texto) => texto.replace(/ \(id \d+\)/g, '').replace(/\bid \d+, /g, '');

export async function contestarLocal(pregunta, opciones) {
  const r = await contestar(pregunta, opciones);
  return r && { ...r, decir: sinIds(r.decir) };
}

async function contestar(pregunta, { negocioId, verPlata }) {
  const c = await import('./consultas.js');
  switch (pregunta.tipo) {
    case 'deudores':
      return { decir: (await c.deudores(negocioId)).texto, ir: 'nav/cobros' };
    case 'stock':
      return { decir: (await c.stockBajo(negocioId)).texto, ir: 'nav/productos' };
    case 'inactivos':
      return { decir: (await c.clientesInactivos(negocioId, pregunta.dias)).texto, ir: 'nav/clientes' };
    case 'cliente':
      return { decir: (await c.fichaCliente(negocioId, String(pregunta.id))).texto };
    case 'agenda':
      return { decir: (await c.agendaDelDia(negocioId, pregunta.dia)).texto, ir: 'nav/turnos' };
    case 'periodo':
      if (!verPlata) return null;
      return { decir: (await c.resumenPeriodo(negocioId, pregunta.desde, pregunta.hasta, { verPlata, nombre: pregunta.nombre })).texto, ir: 'nav/panorama' };
    case 'comisiones':
      if (!verPlata) return null;
      return { decir: (await c.comisiones(negocioId)).texto, ir: 'nav/panorama' };
    default:
      return null;
  }
}
