// Clases con cupo (Tarea 11 del plan de funciones).
// Una clase es una plantilla semanal; las inscripciones son por fecha concreta.

export function lugaresDisponibles(clase, inscriptos) {
  const cupo = Number(clase?.cupo);
  const ocupados = Number(inscriptos) || 0;
  if (!Number.isFinite(cupo)) return 0;
  return Math.max(0, cupo - ocupados);
}

// Devuelve { ok, motivo } para que la API responda 409 con un mensaje útil.
export function puedeInscribir(clase, inscriptos, yaInscripto = false) {
  if (clase && clase.activo === false) return { ok: false, motivo: 'CLASE_INACTIVA' };
  if (yaInscripto) return { ok: false, motivo: 'YA_INSCRIPTO' };
  if (lugaresDisponibles(clase, inscriptos) <= 0) return { ok: false, motivo: 'SIN_CUPO' };
  return { ok: true, motivo: null };
}

export const MOTIVO_INSCRIPCION = {
  CLASE_INACTIVA: 'La clase está desactivada.',
  YA_INSCRIPTO: 'Ese socio ya está anotado en esta clase.',
  SIN_CUPO: 'No quedan lugares en esta clase.',
};
