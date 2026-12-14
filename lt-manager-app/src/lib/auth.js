import { cookies } from 'next/headers';
import crypto from 'crypto';
import prisma from './prisma';
import bcrypt from 'bcryptjs';

// En desarrollo local se permite un secreto por defecto para poder correr sin configurar nada.
// En producción es obligatorio: sin SESSION_SECRET no se pueden firmar sesiones y falla de forma explícita.
// Generado por primera vez en el arranque de desarrollo y persistido en .env por `npm run db:push`/dev.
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

function sign(data) {
  return crypto.createHmac('sha256', obtenerSecret()).update(data).digest('hex');
}

// Las cookies de sesión solo viajan por HTTPS en producción: en desarrollo
// se sirven por http://localhost y marcarlas secure las haría no-enviar.
const COOKIE_SECURE = process.env.NODE_ENV === 'production';

// Compara firmas en tiempo constante. timingSafeEqual exige el mismo largo.
function firmaValida(esperada, recibida) {
  const a = Buffer.from(esperada, 'utf8');
  const b = Buffer.from(recibida || '', 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// Guarda la sesión del usuario en una cookie firmada.
// El payload es `id.versión`: al cambiar la contraseña se incrementa la
// versión del usuario y las cookies emitidas antes quedan inválidas.
export async function crearSesion(usuarioId) {
  const cookieStore = await cookies();
  const usuario = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: { sesionVersion: true },
  });
  const payload = `${usuarioId}.${usuario?.sesionVersion ?? 0}`;
  const token = `${payload}.${sign(payload)}`;
  cookieStore.set('lt_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: COOKIE_SECURE,
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 días
  });
}

// Devuelve { id, version } de una cookie con firma válida, o null.
// Acepta el formato viejo (`id.firma`, versión implícita 0) y el nuevo
// (`id.version.firma`) para no invalidar sesiones abiertas antes del upgrade.
function decodificarSesion(token) {
  if (!token) return null;
  const partes = token.split('.');
  if (partes.length < 2) return null;
  const sig = partes[partes.length - 1];
  const payload = partes.slice(0, -1).join('.');
  if (!payload || !sig || !firmaValida(sign(payload), sig)) return null;
  const [id, version] = payload.split('.');
  const numId = Number(id);
  if (!Number.isFinite(numId)) return null;
  return { id: numId, version: Number(version) || 0 };
}

export async function leerSesion() {
  const cookieStore = await cookies();
  const dato = decodificarSesion(cookieStore.get('lt_session')?.value);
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
  const sesion = decodificarSesion(cookieStore.get('lt_session')?.value);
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
