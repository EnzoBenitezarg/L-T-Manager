import { hmac, firmaValida } from './secreto.js';

// Lleva la versión de sesión del usuario: al cambiar la clave la versión sube
// y el mismo link ya no sirve otra vez.
export function firmaRefreshToken(email, version = 0) {
  const cuerpo = `${email}|${Date.now() + 60 * 60 * 1000}|${version}`;
  return Buffer.from(`${cuerpo}|${hmac(cuerpo)}`, 'utf8').toString('base64url');
}

export function verificarTokenReset(token) {
  if (!token || typeof token !== 'string') return null;
  let contenido;
  try {
    contenido = Buffer.from(token, 'base64url').toString('utf8');
  } catch {
    return null;
  }
  const [email, expStr, version, firma, ...sobrante] = contenido.split('|');
  if (!email || !expStr || !version || !firma || sobrante.length) return null;
  if (!firmaValida(hmac(`${email}|${expStr}|${version}`), firma)) return null;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return null;
  return { email, version: Number(version) };
}

export function generarTokenValorar({ negocioId, clienteId, turnoId }) {
  const cuerpo = `${negocioId}:${clienteId}:${turnoId}`;
  const firmado = `${cuerpo}|${hmac(cuerpo)}`;
  return Buffer.from(firmado, 'utf8').toString('base64url');
}

export function verificarTokenValorar(token) {
  if (!token || typeof token !== 'string') return null;
  let contenido;
  try {
    contenido = Buffer.from(token, 'base64url').toString('utf8');
  } catch {
    return null;
  }
  const [cuerpo, firma, ...sobrante] = contenido.split('|');
  if (!cuerpo || !firma || sobrante.length) return null;
  if (!firmaValida(hmac(cuerpo), firma)) return null;
  const [negocioId, clienteId, turnoId] = cuerpo.split(':').map(Number);
  if (!Number.isInteger(negocioId) || !Number.isInteger(clienteId) || !Number.isInteger(turnoId)) {
    return null;
  }
  return { negocioId, clienteId, turnoId };
}

export const VIGENCIA_VERIFICACION_MS = 24 * 60 * 60 * 1000;
// Prefijo propio en la firma: un link de verificación no sirve para otra cosa.
const firmaDeEmail = (cuerpo) => hmac(`verificar-email\n${cuerpo}`);

export function firmaVerificacionEmail(usuarioId, email, ahora = Date.now()) {
  const cuerpo = Buffer.from(JSON.stringify([usuarioId, email, ahora + VIGENCIA_VERIFICACION_MS])).toString('base64url');
  return `${cuerpo}.${firmaDeEmail(cuerpo)}`;
}

export function verificarTokenEmail(token, ahora = Date.now()) {
  const [cuerpo, firma, ...sobrante] = String(token || '').split('.');
  if (!cuerpo || !firma || sobrante.length || !firmaValida(firmaDeEmail(cuerpo), firma)) return null;
  const [usuarioId, email, vence] = JSON.parse(Buffer.from(cuerpo, 'base64url').toString('utf8'));
  return vence >= ahora ? { usuarioId, email } : null;
}
