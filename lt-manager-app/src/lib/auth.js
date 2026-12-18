import { cookies } from 'next/headers';
import prisma from './prisma';
import bcrypt from 'bcryptjs';

import { crearTokenSesion, leerTokenSesion, DURACION_SESION_S } from './sesion.js';

// Las cookies de sesión solo viajan por HTTPS en producción: en desarrollo
// se sirven por http://localhost y marcarlas secure las haría no-enviar.
const COOKIE_SECURE = process.env.NODE_ENV === 'production';

// Guarda la sesión del usuario en una cookie firmada.
// El payload es `id.versión`: al cambiar la contraseña se incrementa la
// versión del usuario y las cookies emitidas antes quedan inválidas.
export async function crearSesion(usuarioId) {
  const cookieStore = await cookies();
  const usuario = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: { sesionVersion: true },
  });
  const token = crearTokenSesion(usuarioId, usuario?.sesionVersion ?? 0);
  cookieStore.set('lt_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: COOKIE_SECURE,
    path: '/',
    maxAge: DURACION_SESION_S,
  });
}

export async function leerSesion() {
  const cookieStore = await cookies();
  const dato = leerTokenSesion(cookieStore.get('lt_session')?.value);
  return dato ? dato.id : null;
}

export async function cerrarSesion() {
  const cookieStore = await cookies();
  cookieStore.set('lt_session', '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: COOKIE_SECURE,
    path: '/',
    maxAge: 0,
  });
}

// Obtiene el usuario logueado o null.
// La versión de la cookie tiene que coincidir con la del usuario: si cambió
// la contraseña, la sesión vieja queda revocada aunque la firma sea buena.
export async function getUsuario() {
  const cookieStore = await cookies();
  const sesion = leerTokenSesion(cookieStore.get('lt_session')?.value);
  if (!sesion) return null;
  const usuario = await prisma.usuario.findUnique({
    where: { id: sesion.id },
    include: {
      negocios: { orderBy: { creadoEn: 'asc' } },
      miembros: { include: { negocio: true } },
    },
  });
  if (!usuario) return null;
  if ((usuario.sesionVersion ?? 0) !== sesion.version) return null;
  return usuario;
}

// Todos los negocios que el usuario puede usar (por ser dueño o miembro)
export function negociosDelUsuario(usuario) {
  const ids = new Set();
  const negocios = [];
  for (const n of usuario?.negocios || []) {
    if (ids.has(n.id)) continue;
    ids.add(n.id);
    negocios.push(n);
  }
  for (const m of usuario?.miembros || []) {
    // Un miembro desactivado pierde el acceso al negocio.
    if (!m.negocio || m.activo === false || ids.has(m.negocio.id)) continue;
    ids.add(m.negocio.id);
    negocios.push(m.negocio);
  }
  return negocios;
}

// Obtiene el negocio "activo" del usuario (el que se eligió en el menú)
export async function getNegocioActivo() {
  const usuario = await getUsuario();
  if (!usuario) return null;
  const cookieStore = await cookies();
  const negocioId = Number(cookieStore.get('lt_negocio')?.value);
  const negocios = negociosDelUsuario(usuario);
  const negocio = negocios.find((n) => n.id === negocioId);
  // Si no hay negocio activo o no tiene acceso, usa el primero
  return negocio || negocios[0] || null;
}

// Es el registro de miembro del usuario logueado dentro del negocio activo.
// Devuelve null si el usuario no es miembro (pero puede ser dueño vía usuarioId).
export async function getMiembroActivo(negocioId) {
  const id = await leerSesion();
  if (!id || !negocioId) return null;
  return prisma.miembro.findFirst({ where: { usuarioId: id, negocioId } });
}

export async function setNegocioActivo(negocioId) {
  const cookieStore = await cookies();
  cookieStore.set('lt_negocio', String(negocioId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: COOKIE_SECURE,
    path: '/',
  });
}

// Utilidad para hash de contraseñas
export function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

export function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}
