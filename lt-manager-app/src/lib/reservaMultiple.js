// Reserva con varios servicios encadenados (Tarea 24 del plan de funciones).
// La lógica vive acá para poder testearla sin base: el endpoint público la usa
// para calcular la duración total y repartir los turnos en el tiempo.

export const MAX_SERVICIOS_POR_RESERVA = 4;

// Duración total en minutos de la selección.
export function duracionTotal(servicios) {
  return (servicios || []).reduce((acc, s) => acc + (Number(s?.duracion) || 0), 0);
}

// Reparte los servicios desde `inicio`, uno detrás del otro.
// Devuelve [{ servicioId, inicio, fin }] con fechas concretas.
export function encadenar(inicio, servicios) {
  let cursor = new Date(inicio).getTime();
  if (!Number.isFinite(cursor)) return [];
  return (servicios || []).map((s) => {
    const minutos = Number(s?.duracion) || 0;
    const desde = new Date(cursor);
    cursor += minutos * 60000;
    return { servicioId: s.id, inicio: desde, fin: new Date(cursor) };
  });
}

// Valida la selección antes de tocar la base.
export function validarSeleccion(servicios) {
  if (!Array.isArray(servicios) || servicios.length === 0) {
    return { ok: false, motivo: 'SIN_SERVICIOS' };
  }
  if (servicios.length > MAX_SERVICIOS_POR_RESERVA) {
    return { ok: false, motivo: 'DEMASIADOS_SERVICIOS' };
  }
  const ids = servicios.map((s) => Number(s?.id));
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    return { ok: false, motivo: 'SERVICIO_INVALIDO' };
  }
  if (new Set(ids).size !== ids.length) {
    return { ok: false, motivo: 'SERVICIO_REPETIDO' };
  }
  if (servicios.some((s) => (Number(s?.duracion) || 0) <= 0)) {
    return { ok: false, motivo: 'DURACION_INVALIDA' };
  }
  return { ok: true, motivo: null };
}

export const MOTIVO_SELECCION = {
  SIN_SERVICIOS: 'Elegí al menos un servicio.',
  DEMASIADOS_SERVICIOS: `Podés reservar hasta ${MAX_SERVICIOS_POR_RESERVA} servicios por turno.`,
  SERVICIO_INVALIDO: 'Alguno de los servicios elegidos no es válido.',
  SERVICIO_REPETIDO: 'No repitas el mismo servicio en una reserva.',
  DURACION_INVALIDA: 'Hay un servicio sin duración configurada.',
};
