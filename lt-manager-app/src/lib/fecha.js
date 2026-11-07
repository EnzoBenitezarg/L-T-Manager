// Utilidades de fechas y horas en HORA LOCAL (Argentina, sin UTC).
// Formateo y comparaciones con date-fns; la API pública se mantiene estable
// para no romper a los callers (mismas salidas que antes).

import { format, formatDistance, isToday, isYesterday } from 'date-fns';
import { es } from 'date-fns/locale';

const esLocale = { locale: es };

// Fecha local como 'YYYY-MM-DD'
export function toDateString(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Día de la semana local: 0=Domingo .. 6=Sábado
export function diaSemana(date) {
  return new Date(date).getDay();
}

// "14:30" -> 870 (minutos desde medianoche). Devuelve null si el formato no es válido.
export function aMinutos(hhmm) {
  if (!hhmm) return null;
  const [h, m] = String(hhmm).split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

// Date -> minutos desde medianoche
export function minutosDelDia(date) {
  const d = new Date(date);
  return d.getHours() * 60 + d.getMinutes();
}

// Date local -> 'YYYY-MM-DDTHH:MM' (para <input type="datetime-local">)
export function aDatetimeLocal(date) {
  const d = new Date(date);
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const da = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${d.getFullYear()}-${mo}-${da}T${h}:${mi}`;
}

// Etiqueta corta de día: "Hoy", "Ayer" o "17 sept"
export function diaLegible(fecha) {
  const d = new Date(fecha);
  if (isToday(d)) return 'Hoy';
  if (isYesterday(d)) return 'Ayer';
  return format(d, 'd MMM', esLocale);
}

// Hora local corta: "14:30"
export function horaCorta(fecha) {
  return format(new Date(fecha), 'HH:mm');
}

// Fecha corta: "sáb 20 sep"
export function fechaCorta(fecha) {
  return format(new Date(fecha), 'EEE d MMM', esLocale);
}

// Fecha legible completa en es-AR: "jueves 17 de septiembre"
export function fechaLegible(fecha) {
  return format(new Date(fecha), 'EEEE d \'de\' MMMM', esLocale);
}

// Fecha + hora legible: "jueves 17 de septiembre, 14:30"
export function fechaHoraLegible(fecha) {
  return format(new Date(fecha), 'EEEE d \'de\' MMMM, HH:mm', esLocale);
}

// Marca "hace X" relativa (ej: "hace 3 días"). Devuelve '' si está en el futuro.
export function hace(fecha) {
  const f = new Date(fecha);
  const hoy = new Date();
  if (f.getTime() > hoy.getTime()) return '';
  return formatDistance(f, hoy, esLocale);
}