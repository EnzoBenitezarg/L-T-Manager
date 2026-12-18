import prisma from './prisma';
import { toDateString, aMinutos, minutosDelDia } from './fecha';
import { tramosDelDia, textoTramos } from './disponibilidad.js';
import { reglasDelNegocio } from './agenda';
import { MINUTOS_SENA_PROMESA, whereSeniasExpiradas } from './turnosExpiracion.js';

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

// Estados válidos de un turno: fuente única para la API (validación) y la IA.
export const ESTADOS_TURNO = ['PENDIENTE', 'CONFIRMADO', 'COMPLETADO', 'FALTA_PAGAR', 'NO_SHOW', 'CANCELADO'];

function finDelTurno(inicio, duracion) {
  return new Date(new Date(inicio).getTime() + (Number(duracion) || 0) * 60000);
}

// ¿El profesional tiene un receso (días libres, F24) que cubre la fecha del turno?
// El rango es inclusivo por día: fechaInicio 00:00 <= día <= fechaFin 23:59.
export async function tieneRecesoActivo({ negocioId, profesionalId, fecha }) {
  if (!profesionalId) return false;
  const diaIni = new Date(fecha);
  diaIni.setHours(0, 0, 0, 0);
  const diaFin = new Date(fecha);
  diaFin.setHours(23, 59, 59, 999);
  const receso = await prisma.receso.findFirst({
    where: {
      negocioId,
      profesionalId: Number(profesionalId),
      fechaInicio: { lte: diaFin },
      fechaFin: { gte: diaIni },
    },
  });
  return !!receso;
}

// Valida un turno propuesto contra:
//  1) horario de atención del negocio (si configuró alguno),
//  2) bloqueos del día / recurrentes,
//  3) días libres del profesional (receso F24),
//  4) turnos existentes del mismo día (sin superponerse).
// El choque es POR PROFESIONAL: dos profesionales distintos pueden estar
// a la misma hora. Un turno "sin asignar" (profesionalId = null) choca con todos.
// Devuelve un array de errores en español claro (vacío = ok).
export async function validarTurno({ negocioId, inicio, duracion, profesionalId, ignorarTurnoId }) {
  const errores = [];
  const ini = new Date(inicio);
  if (Number.isNaN(ini.getTime())) {
    return ['La fecha y hora no son válidas'];
  }

  const fin = finDelTurno(ini, duracion);
  const fechaStr = toDateString(ini);
  const dia = ini.getDay();
  const iniMin = minutosDelDia(ini);
  const finMin = minutosDelDia(fin);

  // 1) Horario de atención (solo se aplica si el negocio configuró horarios),
  //    con el corte del mediodía que el dueño haya puesto.
  const horarios = await prisma.horario.findMany({ where: { negocioId } });
  if (horarios.length > 0) {
    const negocio = await prisma.negocio.findUnique({ where: { id: negocioId }, select: { config: true } });
    const tramos = tramosDelDia(horarios, reglasDelNegocio(negocio?.config), dia);
    if (!tramos.length) {
      errores.push(`El ${DIAS[dia]} no se trabaja, no hay horario de atención ese día.`);
    } else if (!tramos.some(([a, b]) => iniMin >= a && finMin <= b)) {
      errores.push(`El turno tiene que entrar en el horario de atención (${textoTramos(tramos)}).`);
    }
  }

  // 2) Bloqueos: día recurrente, día completo o rango de horas
  const bloqueos = await prisma.bloqueo.findMany({ where: { negocioId } });
  const bloqueoRecurrente = bloqueos.find((b) => b.diaSemana != null && b.diaSemana === dia);
  const bloqueosDelDia = bloqueos.filter((b) => b.diaSemana == null && toDateString(b.fecha) === fechaStr);
  const bloqueoCompleto = bloqueosDelDia.find((b) => !b.horaInicio);
  if (bloqueoRecurrente || bloqueoCompleto) {
    errores.push('Ese día está bloqueado (no laborable).');
  } else {
    for (const b of bloqueosDelDia) {
      const desde = aMinutos(b.horaInicio);
      const hasta = aMinutos(b.horaFin);
      if (iniMin < hasta && finMin > desde) {
        errores.push(`Se superpone con un bloqueo (${b.horaInicio} a ${b.horaFin}).`);
        break;
      }
    }
  }

  // 3) Días libres del profesional (F24): no agenda si está de licencia ese día
  if (profesionalId && (await tieneRecesoActivo({ negocioId, profesionalId, fecha: ini }))) {
    errores.push('El profesional está de licencia ese día.');
  }

  // 4) Choque con otros turnos del mismo día (mismo profesional o sin asignar)
  const t0 = new Date(ini);
  t0.setHours(0, 0, 0, 0);
  const t1 = new Date(ini);
  t1.setHours(23, 59, 59, 999);
  const turnos = await prisma.turno.findMany({
    where: { negocioId, fecha: { gte: t0, lte: t1 }, estado: { not: 'CANCELADO' } },
    include: { cliente: true, servicio: true },
  });
  const profesionalIdNum = profesionalId ? Number(profesionalId) : null;

  for (const t of turnos) {
    if (ignorarTurnoId && t.id === ignorarTurnoId) continue;
    // Solo choca si es el mismo profesional, o alguno de los dos "sin asignar"
    if (profesionalIdNum && t.profesionalId && profesionalIdNum !== t.profesionalId) continue;
    const tIni = new Date(t.fecha);
    const tFin = finDelTurno(tIni, t.duracionOverride || t.servicio?.duracion || 0);
    if (ini < tFin && fin > tIni) {
      const nombre = t.cliente?.nombre || 'otro turno';
      const hora = tIni.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
      errores.push(`Se superpone con ${nombre} (que arranca a las ${hora}).`);
      break;
    }
  }

  return errores;
}
// ── Expiración de señas promesa (Task 3c) ────────────────────────────────
// La lógica pura (constante y condición) vive en turnosExpiracion.js para
// poder testearla sin Prisma; acá queda solo la ejecución contra la DB.
export { MINUTOS_SENA_PROMESA, corteSeniasPendientes, whereSeniasExpiradas } from './turnosExpiracion.js';

// Cancela en bloque las señas promesa vencidas: reserva WEB, PENDIENTE, con
// seña > 0, nunca confirmada por el negocio y creada antes del corte.
// Devuelve cuántas canceló.
export async function expirarSeniasPendientes({ ahora = new Date(), minutos = MINUTOS_SENA_PROMESA } = {}) {
  const res = await prisma.turno.updateMany({
    where: whereSeniasExpiradas({ ahora, minutos }),
    data: { estado: 'CANCELADO', canceladoMotivo: 'SENA_NO_PAGADA' },
  });
  return res.count;
}
