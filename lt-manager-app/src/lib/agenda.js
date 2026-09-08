import prisma from './prisma';
import { toDateString, aMinutos, minutosDelDia } from './fecha';

const PASO_MINUTOS = 30;
// Si el negocio no configuró horarios, las reservas online toman un turno base.
const HORARIO_DEFAULT = ['09:00', '20:00'];

function finDelTurno(inicio, duracion) {
  return new Date(new Date(inicio).getTime() + (Number(duracion) || 0) * 60000);
}

// Horas libres (HH:MM) de un servicio para un día, respetando horarios,
// bloqueos y turnos ya agendados del negocio. Reutiliza la misma lógica de
// validación de turnos del panel (sin profesional = choca con todos).
export async function obtenerSlotsLibres({ negocioId, servicioId, fecha }) {
  const negocioIdNum = Number(negocioId);
  const servicio = await prisma.servicio.findFirst({
    where: { id: Number(servicioId), negocioId: negocioIdNum },
  });
  if (!servicio) return [];

  const d = new Date(`${fecha}T00:00:00`);
  if (Number.isNaN(d.getTime())) return [];
  const dia = d.getDay();
  const duracion = servicio.duracion || PASO_MINUTOS;

  // 1) Horario de atención (o base por defecto si no configuró)
  const horarios = await prisma.horario.findMany({ where: { negocioId: negocioIdNum } });
  let apertura = HORARIO_DEFAULT[0];
  let cierre = HORARIO_DEFAULT[1];
  if (horarios.length > 0) {
    const horario = horarios.find((h) => h.diaSemana === dia);
    if (!horario || !horario.abierto || !horario.apertura || !horario.cierre) return [];
    apertura = horario.apertura;
    cierre = horario.cierre;
  }
  const desde = aMinutos(apertura);
  const hasta = aMinutos(cierre);

  // 2) Bloqueos del día / recurrentes
  const bloqueos = await prisma.bloqueo.findMany({ where: { negocioId: negocioIdNum } });
  const bloqueoRecurrente = bloqueos.find((b) => b.diaSemana != null && b.diaSemana === dia);
  const bloqueosDelDia = bloqueos.filter((b) => b.diaSemana == null && toDateString(b.fecha) === fecha);
  const bloqueoCompleto = bloqueosDelDia.find((b) => !b.horaInicio);
  if (bloqueoRecurrente || bloqueoCompleto) return [];

  // 3) Turnos del día (las reservas sin profesional chocan con todos)
  const t1 = new Date(`${fecha}T23:59:59`);
  const turnos = await prisma.turno.findMany({
    where: { negocioId: negocioIdNum, fecha: { gte: d, lte: t1 } },
    include: { servicio: true },
  });

  const slots = [];
  for (let ini = desde; ini + duracion <= hasta; ini += PASO_MINUTOS) {
    const fin = ini + duracion;
    let choca = false;

    for (const b of bloqueosDelDia) {
      const bd = aMinutos(b.horaInicio);
      const bh = aMinutos(b.horaFin);
      if (ini < bh && fin > bd) {
        choca = true;
        break;
      }
    }
    if (choca) continue;

    for (const t of turnos) {
      const tIni = minutosDelDia(t.fecha);
      const tFin = tIni + (t.duracionOverride || t.servicio?.duracion || 0);
      if (ini < tFin && fin > tIni) {
        choca = true;
        break;
      }
    }
    if (choca) continue;

    const hh = String(Math.floor(ini / 60)).padStart(2, '0');
    const mm = String(ini % 60).padStart(2, '0');
    slots.push(`${hh}:${mm}`);
  }

  return slots;
}

export { finDelTurno };