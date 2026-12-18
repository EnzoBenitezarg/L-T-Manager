// Cálculo de horarios libres, sin base de datos (se prueba en tests/disponibilidad.test.mjs).
//
// Lo usan la reserva pública, el reagendado del cliente y la validación de turnos
// del panel. Las consultas a la base viven en agenda.js; acá solo hay cuentas.
//
// Las reglas que pone el dueño se guardan en Negocio.config.reservas:
//   intervalo        cada cuántos minutos se ofrece un horario
//   margen           minutos libres entre un turno y el siguiente
//   anticipacionMin  minutos mínimos entre "ahora" y el turno
//   diasMax          hasta cuántos días adelante se puede reservar
//   pausas           { [diaSemana]: { desde: 'HH:MM', hasta: 'HH:MM' } } corte del mediodía
//   elegirProfesional  el cliente elige con quién se atiende
//   profesionales    ids de Miembro que reciben reservas online (null = todos)
//   senia            { activa, porcentaje } seña sugerida al reservar
//   mensaje          nota que ve el cliente antes de confirmar

export const INTERVALOS = [10, 15, 20, 30, 45, 60];
export const MARGENES = [0, 5, 10, 15, 20, 30];
export const ANTICIPACIONES = [0, 30, 60, 120, 240, 720, 1440, 2880];
export const DIAS_MAXIMOS = [7, 14, 30, 60, 90];
export const PORCENTAJES_SENIA = [10, 20, 30, 40, 50];

export const REGLAS_DEFAULT = Object.freeze({
  intervalo: 30,
  margen: 0,
  anticipacionMin: 60,
  diasMax: 30,
  pausas: {},
  elegirProfesional: true,
  profesionales: null,
  senia: { activa: false, porcentaje: 30 },
  mensaje: '',
});

// Si el negocio no cargó horarios, se ofrece de 9 a 20.
const HORARIO_BASE = [9 * 60, 20 * 60];

export function aMin(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ''));
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 24 || mi > 59) return null;
  return h * 60 + mi;
}

export function aHora(min) {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}

export function fechaLocal(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const elegido = (valor, opciones, def) => (opciones.includes(Number(valor)) ? Number(valor) : def);

// Lo que venga de la base o del formulario se limpia acá: nunca se confía en el JSON.
export function normalizarReglas(crudo) {
  const r = crudo && typeof crudo === 'object' && !Array.isArray(crudo) ? crudo : {};
  const pausas = {};
  if (r.pausas && typeof r.pausas === 'object') {
    for (const [dia, p] of Object.entries(r.pausas)) {
      const d = Number(dia);
      const desde = aMin(p?.desde);
      const hasta = aMin(p?.hasta);
      if (Number.isInteger(d) && d >= 0 && d <= 6 && desde != null && hasta != null && hasta > desde) {
        pausas[d] = { desde: aHora(desde), hasta: aHora(hasta) };
      }
    }
  }
  const profesionales = Array.isArray(r.profesionales)
    ? [...new Set(r.profesionales.map(Number).filter((n) => Number.isInteger(n) && n > 0))]
    : null;
  return {
    intervalo: elegido(r.intervalo, INTERVALOS, REGLAS_DEFAULT.intervalo),
    margen: elegido(r.margen, MARGENES, REGLAS_DEFAULT.margen),
    anticipacionMin: elegido(r.anticipacionMin, ANTICIPACIONES, REGLAS_DEFAULT.anticipacionMin),
    diasMax: elegido(r.diasMax, DIAS_MAXIMOS, REGLAS_DEFAULT.diasMax),
    pausas,
    elegirProfesional: r.elegirProfesional === undefined ? true : Boolean(r.elegirProfesional),
    profesionales,
    senia: {
      activa: Boolean(r.senia?.activa),
      porcentaje: elegido(r.senia?.porcentaje, PORCENTAJES_SENIA, REGLAS_DEFAULT.senia.porcentaje),
    },
    mensaje: String(r.mensaje || '').trim().slice(0, 240),
  };
}

// Tramos de atención de un día en minutos: [[540, 780], [960, 1200]].
// [] = ese día no se atiende.
export function tramosDelDia(horarios, reglas, dia) {
  let tramos;
  if (!horarios || horarios.length === 0) {
    tramos = [HORARIO_BASE];
  } else {
    const h = horarios.find((x) => x.diaSemana === dia);
    const desde = aMin(h?.apertura);
    const hasta = aMin(h?.cierre);
    if (!h || !h.abierto || desde == null || hasta == null || hasta <= desde) return [];
    tramos = [[desde, hasta]];
  }
  const p = reglas?.pausas?.[dia];
  const pd = aMin(p?.desde);
  const ph = aMin(p?.hasta);
  if (pd != null && ph != null && ph > pd) {
    tramos = tramos
      .flatMap(([a, b]) => [
        [a, Math.min(b, pd)],
        [Math.max(a, ph), b],
      ])
      .filter(([a, b]) => b > a);
  }
  return tramos;
}

export function textoTramos(tramos) {
  if (!tramos.length) return 'cerrado';
  return tramos.map(([a, b]) => `${aHora(a)} a ${aHora(b)}`).join(' y ');
}

// Desde qué minuto del día se puede reservar en `fecha`, según la anticipación
// mínima y los días máximos. null = ese día no se puede.
export function minimoDelDia(fecha, ahora, reglas) {
  const limite = new Date(ahora.getTime() + (reglas.anticipacionMin || 0) * 60000);
  const tope = new Date(ahora);
  tope.setHours(0, 0, 0, 0);
  tope.setDate(tope.getDate() + reglas.diasMax);
  if (fecha > fechaLocal(tope)) return null;
  const diaLimite = fechaLocal(limite);
  if (fecha < diaLimite) return null;
  if (fecha > diaLimite) return 0;
  return limite.getHours() * 60 + limite.getMinutes() + (limite.getSeconds() > 0 ? 1 : 0);
}

// Horarios libres de un día.
//   tramos        de tramosDelDia
//   bloqueos      [{ desde, hasta }] en minutos (los de día completo los filtra quien llama)
//   turnos        [{ ini, fin, profesionalId }] en minutos; profesionalId null choca con todos
//   profesionales ids que pueden atender ese día (ya sin los que están de licencia)
//   hayEquipo     el negocio tiene profesionales cargados
// Devuelve [{ hora: 'HH:MM', profesionales: [ids libres] }].
//
// Además de los horarios redondos (cada `intervalo`), ofrece el horario justo
// después de cada turno: si un corte termina 10:40, el próximo puede entrar a
// las 10:40 y no quedan 20 minutos muertos.
export function libresDelDia({
  tramos,
  bloqueos = [],
  turnos = [],
  profesionales = [],
  hayEquipo = false,
  duracion,
  intervalo = 30,
  margen = 0,
  minimo = 0,
  profesionalId = null,
}) {
  const dur = Number(duracion) || 0;
  if (dur <= 0 || minimo == null) return [];
  const candidatos = profesionalId
    ? profesionales.filter((p) => p === Number(profesionalId))
    : profesionales;
  if (hayEquipo && candidatos.length === 0) return [];

  const inicios = new Set();
  for (const [a, b] of tramos) {
    for (let s = a; s + dur <= b; s += intervalo) inicios.add(s);
    for (const t of turnos) {
      const s = t.fin + margen;
      if (s >= a && s + dur <= b) inicios.add(s);
    }
  }

  const choca = (s, fin, t) => s < t.fin + margen && fin + margen > t.ini;
  const libres = [];
  for (const s of [...inicios].sort((x, y) => x - y)) {
    if (s < minimo) continue;
    const fin = s + dur;
    if (bloqueos.some((b) => s < b.hasta && fin > b.desde)) continue;
    if (!hayEquipo) {
      if (!turnos.some((t) => choca(s, fin, t))) libres.push({ hora: aHora(s), profesionales: [] });
      continue;
    }
    const quienes = candidatos.filter(
      (p) => !turnos.some((t) => (t.profesionalId == null || t.profesionalId === p) && choca(s, fin, t))
    );
    if (quienes.length) libres.push({ hora: aHora(s), profesionales: quienes });
  }
  return libres;
}

// Ratos sin nadie en la agenda, para mostrarlos como un renglón más del día.
// Solo los que alcanzan para dar un turno (`largo` minutos o más).
export function huecosDelDia({ tramos, bloqueos = [], turnos = [], minimo = 0, largo = 30 }) {
  if (minimo == null) return [];
  const desdeAhora = Math.ceil(minimo / 15) * 15;
  const ocupado = [...bloqueos.map((b) => [b.desde, b.hasta]), ...turnos.map((t) => [t.ini, t.fin])].sort((a, b) => a[0] - b[0]);
  const huecos = [];
  const sumar = (a, b) => { if (b - a >= largo) huecos.push({ desde: aHora(a), hasta: aHora(b) }); };
  for (const [abre, cierra] of tramos) {
    let libre = Math.max(abre, desdeAhora);
    for (const [ini, fin] of ocupado) {
      if (fin <= libre) continue;
      if (ini >= cierra) break;
      sumar(libre, ini);
      libre = fin;
    }
    sumar(libre, cierra);
  }
  return huecos;
}

// Con "cualquiera", el turno va al profesional libre con menos turnos ese día.
export function repartir(libres, turnos) {
  if (!libres?.length) return null;
  const carga = (p) => turnos.filter((t) => t.profesionalId === p).length;
  return [...libres].sort((a, b) => carga(a) - carga(b))[0];
}

export function montoSenia(precio, reglas) {
  if (!reglas?.senia?.activa) return 0;
  return Math.round(((Number(precio) || 0) * reglas.senia.porcentaje) / 100 / 100) * 100;
}
