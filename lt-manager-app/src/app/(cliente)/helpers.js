// Helpers de visualización de reservas en el portal del cliente.
import { RUBROS } from '@/lib/navegacion';

export const ESTADOS = {
  PENDIENTE: { label: 'Pendiente', color: 'var(--c-yellow)', bg: 'var(--c-yellow-dim)' },
  COMPLETADO: { label: 'Completado', color: 'var(--c-green)', bg: 'var(--c-green-dim)' },
  CANCELADO: { label: 'Cancelado', color: 'var(--c-red)', bg: 'var(--c-red-dim)' },
  FALTA_PAGAR: { label: 'Debe', color: 'var(--c-red)', bg: 'var(--c-red-dim)' },
};

export function etiquetaEstado(estado) {
  return ESTADOS[estado] || { label: estado || 'Pendiente', color: 'var(--c-yellow)', bg: 'var(--c-yellow-dim)' };
}

export function formatoFecha(fecha) {
  const d = new Date(fecha);
  const opciones = { weekday: 'long', day: 'numeric', month: 'long' };
  const fechaLarga = d.toLocaleDateString('es-AR', opciones);
  const hora = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
  return { fechaLarga, hora };
}

export function formatearPrecio(precio) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(Number(precio) || 0);
}

export function emojiRubro(rubro) {
  return RUBROS.find((r) => r.key === rubro)?.emoji || '🏪';
}

export function puedeCancelar(turno, ahora = Date.now()) {
  return turno.estado === 'PENDIENTE' && new Date(turno.fecha).getTime() > ahora;
}