import crypto from 'node:crypto';

// Único lugar de donde sale el secreto con el que se firman sesiones y links.
// En producción es obligatorio; en local hay un valor por defecto para correr sin configurar.
export function obtenerSecret() {
  const secreto =
    process.env.SESSION_SECRET ||
    (process.env.NODE_ENV === 'production' ? null : 'lT-manager-secret-local-dev-2026');
  if (!secreto) {
    throw new Error(
      'SESSION_SECRET no está definido. Configurá la variable de entorno SESSION_SECRET antes de arrancar en producción.'
    );
  }
  return secreto;
}

export function hmac(dato, codificacion = 'base64url') {
  return crypto.createHmac('sha256', obtenerSecret()).update(dato).digest(codificacion);
}

// Comparación en tiempo constante.
export function firmaValida(esperada, recibida) {
  const a = Buffer.from(String(esperada));
  const b = Buffer.from(String(recibida ?? ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
