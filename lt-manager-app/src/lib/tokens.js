import crypto from 'node:crypto';

const SECRET =
  process.env.SESSION_SECRET ||
  (process.env.NODE_ENV === 'production' ? null : 'lT-manager-secret-local-dev-2026');

function obtenerSecret() {
  if (!SECRET) {
    throw new Error(
      'SESSION_SECRET no está definido. Configurá la variable de entorno SESSION_SECRET antes de arrancar en producción.'
    );
  }
  return SECRET;
}

function hmac(dato) {
  return crypto.createHmac('sha256', obtenerSecret()).update(dato).digest('base64url');
}

function firmaValida(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function firmaRefreshToken(email) {
  const exp = Date.now() + 60 * 60 * 1000;
  const cuerpo = `${email}|${exp}|${hmac(`${email}|${exp}`)}`;
  return Buffer.from(cuerpo, 'utf8').toString('base64url');
}

export function verificarTokenReset(token) {
  if (!token || typeof token !== 'string') return null;
  let contenido;
  try {
    contenido = Buffer.from(token, 'base64url').toString('utf8');
  } catch {
    return null;
  }
  const [email, expStr, firma, ...sobrante] = contenido.split('|');
  if (!email || !expStr || !firma || sobrante.length) return null;
  if (!firmaValida(hmac(`${email}|${expStr}`), firma)) return null;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return null;
  return { email };
}