// Quién es dueño de un email. Una cuenta nueva no lo demuestra hasta abrir el
// link que se le manda (o entrar con Google, o restablecer la clave por mail).
// Todo lo que se concede "por email" tiene que preguntar acá.

export function emailValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || ''));
}

export function emailVerificado(usuario) {
  return !!usuario?.emailVerificadoEn;
}

// Un usuario es admin de la plataforma si tiene el flag esAdmin o su email
// verificado está en ADMIN_EMAILS. Nunca confiar en el cliente: esto se evalúa en el server.
export function esAdmin(usuario) {
  if (!usuario) return false;
  if (usuario.esAdmin === true) return true;
  if (!emailVerificado(usuario)) return false;
  const emails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return emails.includes(String(usuario.email || '').toLowerCase());
}

// ¿El link abierto puede verificar la cuenta que tiene la sesión? Exigir la
// sesión evita que el dueño del correo confirme, sin querer, una cuenta que otra
// persona creó con su email.
export function puedeConfirmar(dato, usuario) {
  if (!dato) return 'INVALIDO';
  if (!usuario) return 'SIN_SESION';
  if (usuario.id !== dato.usuarioId) return 'OTRA_CUENTA';
  return usuario.email === dato.email ? 'OK' : 'INVALIDO';
}

// Qué cambiar en una cuenta cuando Google acredita `claims.email`. null = nada.
export function cambiosPorGoogle(usuario, claims, ahora = new Date()) {
  const mismoEmail = usuario.email === claims.email;
  const ajena = mismoEmail && usuario.googleSub !== claims.sub && !emailVerificado(usuario);
  if (!usuario.googleSub || ajena) {
    // La clave pudo ponerla otra persona: se anula junto con las sesiones
    // abiertas (se recupera con "Olvidé mi clave").
    return {
      googleSub: claims.sub,
      password: null,
      sesionVersion: { increment: 1 },
      ...(mismoEmail && { emailVerificadoEn: ahora }),
    };
  }
  if (mismoEmail && usuario.googleSub === claims.sub && !emailVerificado(usuario)) {
    return { emailVerificadoEn: ahora };
  }
  return null;
}
