import { hmac, firmaValida } from './secreto.js';

export const DURACION_SESION_S = 60 * 60 * 24 * 7;

// El vencimiento va firmado dentro del token: el maxAge de la cookie solo lo
// respeta el navegador, y una cookie copiada serviría para siempre.
export function crearTokenSesion(usuarioId, version, ahora = Date.now()) {
  const payload = `${usuarioId}.${version}.${ahora + DURACION_SESION_S * 1000}`;
  return `${payload}.${hmac(payload, 'hex')}`;
}

// Devuelve { id, version } si la firma es buena y no venció; si no, null.
export function leerTokenSesion(token, ahora = Date.now()) {
  const partes = String(token || '').split('.');
  if (partes.length !== 4) return null;
  const [id, version, vence, firma] = partes;
  if (!firmaValida(hmac(`${id}.${version}.${vence}`, 'hex'), firma)) return null;
  if (!(Number(vence) > ahora) || !Number.isInteger(Number(id))) return null;
  return { id: Number(id), version: Number(version) || 0 };
}
