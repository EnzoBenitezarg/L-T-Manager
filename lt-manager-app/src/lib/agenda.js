import prisma from './prisma';
import { parseConfig } from './negocioConfig';
import {
  normalizarReglas,
  tramosDelDia,
  minimoDelDia,
  libresDelDia,
  huecosDelDia,
  aMin,
  fechaLocal,
} from './disponibilidad.js';

// Serializa las reservas de un negocio para un día, dentro de una transacción.
// El lock va por día y no por hora de inicio: dos turnos que se pisan pueden
// empezar a horas distintas (10:00 y 10:30) y tienen que esperarse igual.
export async function bloquearDia(tx, negocioId, inicio) {
  const d = new Date(inicio);
  const dia = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${negocioId}::int, ${dia}::int)`;
}

export function reglasDelNegocio(config) {
  return normalizarReglas(parseConfig(config).reservas);
}

// Trae de una vez todo lo que hace falta para calcular horarios libres entre
// dos fechas ('YYYY-MM-DD'). `db` puede ser prisma o el `tx` de una transacción.
export async function cargarAgenda(db, negocioId, desde, hasta) {
  const id = Number(negocioId);
  const ini = new Date(`${desde}T00:00:00`);
  const fin = new Date(`${hasta}T23:59:59.999`);
  const negocio = await db.negocio.findUnique({ where: { id }, select: { config: true } });
  const horarios = await db.horario.findMany({ where: { negocioId: id } });
  const bloqueos = await db.bloqueo.findMany({ where: { negocioId: id } });
  const turnos = await db.turno.findMany({
    where: { negocioId: id, fecha: { gte: ini, lte: fin }, estado: { not: 'CANCELADO' } },
    select: { id: true, fecha: true, profesionalId: true, duracionOverride: true, servicio: { select: { duracion: true } } },
  });
  const miembros = await db.miembro.findMany({
    where: { negocioId: id, activo: true },
    select: { id: true, color: true, usuario: { select: { nombre: true } } },
    orderBy: { id: 'asc' },
  });
  const recesos = await db.receso.findMany({
    where: { negocioId: id, fechaFin: { gte: ini }, fechaInicio: { lte: fin } },
    select: { profesionalId: true, fechaInicio: true, fechaFin: true },
  });
  return { reglas: reglasDelNegocio(negocio?.config), horarios, bloqueos, turnos, miembros, recesos };
}

// Profesionales que toman reservas online (todos los activos si el dueño no eligió).
export function profesionalesOnline(agenda) {
  const ids = agenda.miembros.map((m) => m.id);
  const elegidos = agenda.reglas.profesionales;
  return elegidos ? ids.filter((id) => elegidos.includes(id)) : ids;
}

function turnosDelDia(agenda, fecha, ignorarTurnoId) {
  return agenda.turnos
    .filter((t) => t.id !== ignorarTurnoId && fechaLocal(new Date(t.fecha)) === fecha)
    .map((t) => {
      const d = new Date(t.fecha);
      const ini = d.getHours() * 60 + d.getMinutes();
      return { ini, fin: ini + (Number(t.duracionOverride) || Number(t.servicio?.duracion) || 0), profesionalId: t.profesionalId };
    });
}

// Qué se atiende un día: tramos abiertos, bloqueos por hora y desde qué minuto se
// puede dar turno. Sin `tramos` = cerrado, bloqueado entero o ya pasó.
function diaDeTrabajo(agenda, fecha, { ahora, publico }) {
  const { reglas } = agenda;
  const d = new Date(`${fecha}T00:00:00`);
  if (Number.isNaN(d.getTime())) return { estado: 'CERRADO' };
  const dia = d.getDay();

  const tramos = tramosDelDia(agenda.horarios, reglas, dia);
  const recurrente = agenda.bloqueos.some((b) => b.diaSemana != null && b.diaSemana === dia);
  const delDia = agenda.bloqueos.filter((b) => b.diaSemana == null && fechaLocal(new Date(b.fecha)) === fecha);
  if (!tramos.length || recurrente || delDia.some((b) => !b.horaInicio)) return { estado: 'CERRADO' };

  let minimo;
  if (publico) {
    minimo = minimoDelDia(fecha, ahora, reglas);
  } else {
    const hoy = fechaLocal(ahora);
    minimo = fecha < hoy ? null : fecha === hoy ? ahora.getHours() * 60 + ahora.getMinutes() : 0;
  }
  if (minimo == null) return { estado: 'FUERA' };
  const bloqueos = delDia
    .map((b) => ({ desde: aMin(b.horaInicio), hasta: aMin(b.horaFin) }))
    .filter((b) => b.desde != null && b.hasta != null);
  return { tramos, minimo, bloqueos };
}

// Ratos sin nadie en el día, para la agenda del panel.
export function huecosEnFecha(agenda, fecha, ahora = new Date()) {
  const dia = diaDeTrabajo(agenda, fecha, { ahora, publico: false });
  return dia.tramos ? huecosDelDia({ ...dia, turnos: turnosDelDia(agenda, fecha) }) : [];
}

// Horarios libres de un día con todas las reglas aplicadas.
// publico = true: aplica las reglas de la reserva online (intervalo, margen,
// anticipación, días máximos y profesionales elegidos por el dueño).
export function libresEnFecha(agenda, fecha, { duracion, profesionalId = null, ignorarTurnoId = null, ahora = new Date(), publico = true }) {
  const { reglas } = agenda;
  const { estado, tramos, minimo, bloqueos } = diaDeTrabajo(agenda, fecha, { ahora, publico });
  if (!tramos) return { estado, libres: [] };

  const hayEquipo = agenda.miembros.length > 0;
  const enLicencia = new Set(
    agenda.recesos
      .filter((r) => fechaLocal(new Date(r.fechaInicio)) <= fecha && fechaLocal(new Date(r.fechaFin)) >= fecha)
      .map((r) => r.profesionalId)
  );
  const base = publico ? profesionalesOnline(agenda) : agenda.miembros.map((m) => m.id);
  const libres = libresDelDia({
    tramos,
    bloqueos,
    turnos: turnosDelDia(agenda, fecha, ignorarTurnoId),
    profesionales: base.filter((id) => !enLicencia.has(id)),
    hayEquipo,
    duracion,
    intervalo: publico ? reglas.intervalo : 30,
    margen: publico ? reglas.margen : 0,
    minimo,
    profesionalId: profesionalId ? Number(profesionalId) : null,
  });
  return { estado: libres.length ? 'LIBRE' : 'LLENO', libres };
}

export function turnosDeFecha(agenda, fecha) {
  return turnosDelDia(agenda, fecha, null);
}

// Estado de cada día de una ventana, para la tira de días de la reserva pública.
export function resumenDias(agenda, desde, cantidad, opciones) {
  const dias = [];
  const d = new Date(`${desde}T00:00:00`);
  for (let i = 0; i < cantidad; i++) {
    const fecha = fechaLocal(d);
    const { estado, libres } = libresEnFecha(agenda, fecha, opciones);
    dias.push({ fecha, estado, libres: libres.length, primera: libres[0]?.hora || null });
    d.setDate(d.getDate() + 1);
  }
  return dias;
}

// Servicios del negocio a partir de un id o una lista, en el orden pedido.
export async function serviciosPedidos(db, negocioId, ids) {
  const lista = (Array.isArray(ids) ? ids : [ids]).map(Number).filter((n) => Number.isInteger(n) && n > 0);
  if (!lista.length) return [];
  const encontrados = await db.servicio.findMany({ where: { negocioId: Number(negocioId), id: { in: lista } } });
  const porId = new Map(encontrados.map((s) => [s.id, s]));
  return lista.map((id) => porId.get(id)).filter(Boolean);
}

export const duracionDe = (servicios) => servicios.reduce((acc, s) => acc + (Number(s.duracion) || 0), 0);

// Horas libres (HH:MM) de un servicio, o de varios seguidos, para un día.
// La usan el reagendado del cliente y el parseo de reservas por IA.
export async function obtenerSlotsLibres({ negocioId, servicioId, servicios, fecha, profesionalId = null, ignorarTurnoId = null, publico = true }) {
  const lista = await serviciosPedidos(prisma, negocioId, servicios || servicioId);
  if (!lista.length) return [];
  const agenda = await cargarAgenda(prisma, negocioId, fecha, fecha);
  const { libres } = libresEnFecha(agenda, fecha, { duracion: duracionDe(lista), profesionalId, ignorarTurnoId, publico });
  return libres.map((l) => l.hora);
}
