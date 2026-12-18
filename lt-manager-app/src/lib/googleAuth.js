import { cookies } from 'next/headers';
import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { NextResponse } from 'next/server';
import prisma from './prisma';
import { crearSesion } from './auth';
import { TIPOS } from './permisos';
import { puedeEntrarAlPanel } from './planes';
import { cambiosPorGoogle } from './identidad';

// Cookie que guarda state + PKCE verifier del flujo de Google (10 min).
const COOKIE_OAUTH = 'lt_oauth';
const COOKIE_PATH = '/api/auth/google/callback';
const COOKIE_MAX_AGE = 60 * 10;

export const googleConfigurado = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
);

// El OAuth2Client oficial verifica el ID token contra el discovery document
// de Google (firma, iss, aud y exp sin llamadas extra).
function clientDe(request) {
  const { origin } = new URL(request.url);
  return new OAuth2Client({
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    redirectUri: `${origin}/api/auth/google/callback`,
  });
}

async function limpiarCookieOauth(guardar) {
  try {
    guardar.delete(COOKIE_OAUTH);
  } catch {
    // ya no existía o no se pudo escribir la respuesta
  }
}

// ----------------- GET /api/auth/google -----------------
// Arma la URL de consentimiento con state (anti-CSRF) y PKCE, la guarda en
// una cookie httpOnly limitada al callback y redirige a Google.
export async function iniciarLoginGoogle(request) {
  if (!googleConfigurado) {
    return NextResponse.redirect(new URL('/login?error=google_no_config', request.url));
  }

  const oauth = clientDe(request);
  const estado = crypto.randomBytes(24).toString('hex');
  const { codeVerifier, codeChallenge } = await oauth.generateCodeVerifierAsync();

  const authUrl = oauth.generateAuthUrl({
    response_type: 'code',
    code_challenge_method: 'S256',
    code_challenge: codeChallenge,
    scope: ['openid', 'email', 'profile'],
    prompt: 'select_account',
    access_type: 'online',
    state: estado,
  });

  const guardar = await cookies();
  guardar.set(
    COOKIE_OAUTH,
    JSON.stringify({ estado, codeVerifier }),
    {
      httpOnly: true,
      sameSite: 'lax',
      path: COOKIE_PATH,
      maxAge: COOKIE_MAX_AGE,
      secure: process.env.NODE_ENV === 'production',
    }
  );

  return NextResponse.redirect(authUrl);
}

// ----------------- GET /api/auth/google/callback -----------------
// Valida el state, canjea el código por tokens, verifica el ID token,
// crea/vincular la cuenta y abre sesión con la cookie propia del sistema.
export async function callbackGoogle(request) {
  const { searchParams } = new URL(request.url);
  const guardar = await cookies();
  const raw = guardar.get(COOKIE_OAUTH)?.value;

  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  if (error || !code || !state) {
    await limpiarCookieOauth(guardar);
    return NextResponse.redirect(new URL('/login?error=google_denied', request.url));
  }
  if (!raw) {
    return NextResponse.redirect(new URL('/login?error=google_fallo', request.url));
  }

  let esperado;
  try {
    esperado = JSON.parse(raw);
  } catch {
    await limpiarCookieOauth(guardar);
    return NextResponse.redirect(new URL('/login?error=google_denied', request.url));
  }
  if (!esperado?.estado || !esperado?.codeVerifier || esperado.estado !== state) {
    await limpiarCookieOauth(guardar);
    return NextResponse.redirect(new URL('/login?error=google_denied', request.url));
  }
  if (!googleConfigurado) {
    await limpiarCookieOauth(guardar);
    return NextResponse.redirect(new URL('/login?error=google_no_config', request.url));
  }

  const oauth = clientDe(request);

  let tokens;
  try {
    ({ tokens } = await oauth.getToken({ code, codeVerifier: esperado.codeVerifier }));
  } catch {
    await limpiarCookieOauth(guardar);
    return NextResponse.redirect(new URL('/login?error=google_fallo', request.url));
  }

  let claims;
  try {
    const ticket = await oauth.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    claims = ticket.getPayload();
  } catch {
    await limpiarCookieOauth(guardar);
    return NextResponse.redirect(new URL('/login?error=google_fallo', request.url));
  }

  const email = (claims?.email || '').trim().toLowerCase();
  if (!claims?.email_verified || !email) {
    await limpiarCookieOauth(guardar);
    return NextResponse.redirect(new URL('/login?error=google_email', request.url));
  }

  // Busca por email (cuenta existente) o por googleSub (si cambió el email en Google).
  let usuario = await prisma.usuario.findFirst({
    where: { OR: [{ email }, { googleSub: claims.sub }] },
    include: { negocios: { orderBy: { creadoEn: 'asc' } } },
  });

  const esNuevo = !usuario;
  if (esNuevo) {
    usuario = await prisma.usuario.create({
      data: {
        nombre: claims.name?.trim() || email.split('@')[0] || 'Usuario',
        email,
        password: null,
        googleSub: claims.sub,
        emailVerificadoEn: new Date(),
        avatar: claims.picture || null,
      },
      include: { negocios: { orderBy: { creadoEn: 'asc' } } },
    });
  } else {
    const cambios = cambiosPorGoogle(usuario, { email, sub: claims.sub });
    if (cambios) {
      usuario = await prisma.usuario.update({
        where: { id: usuario.id },
        data: { ...cambios, ...(cambios.googleSub && { avatar: claims.picture || usuario.avatar || null }) },
        include: { negocios: { orderBy: { creadoEn: 'asc' } } },
      });
    }
  }

  await crearSesion(usuario.id);
  await limpiarCookieOauth(guardar);
  return NextResponse.redirect(new URL(destinoPostGoogle(usuario, esNuevo), request.url));
}

// Misma lógica de redirect que el login normal, con un caso extra:
// las cuentas nuevas de Google todavía no eligieron tipo ni negocio → completá en /registro.
function destinoPostGoogle(usuario, esNuevo) {
  if (usuario.tipo === TIPOS.CLIENTE) return '/cuenta';
  if (usuario.tipo === TIPOS.EMPLEADO) return '/home';
  if (esNuevo || !usuario.negocios?.length) return '/registro?google=1';
  if (!puedeEntrarAlPanel(usuario)) return '/plan';
  return '/dashboard';
}