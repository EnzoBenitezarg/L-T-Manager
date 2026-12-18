import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { verificarTokenReset } from '@/lib/tokens';
import { validarPassword } from '@/lib/password';
import { ipDe, claveDe, excedido, respuestaLimite } from '@/lib/rateLimit';

export async function POST(request) {
  try {
    const body = await request.json();
    const { token, password } = body;

    // El token es HMAC y no se puede adivinar, pero cada intento cuesta un
    // bcrypt, así que el tope va igual.
    const bloqueado = await excedido([{ clave: claveDe('reset:ip', ipDe(request)), limite: 10 }]);
    if (bloqueado) return respuestaLimite(bloqueado);

    const dato = verificarTokenReset(token);
    if (!dato) return NextResponse.json({ error: 'El link es inválido o expiró' }, { status: 400 });
    const problema = validarPassword(password, { email: dato.email });
    if (problema) return NextResponse.json({ error: problema }, { status: 400 });
    const usuario = await prisma.usuario.findUnique({ where: { email: dato.email } });
    if (!usuario || (usuario.sesionVersion ?? 0) !== dato.version) {
      return NextResponse.json({ error: 'El link es inválido o expiró' }, { status: 400 });
    }
    await prisma.usuario.update({
      where: { email: dato.email },
      data: {
        password: await hashPassword(password),
        // El link llegó a ese correo: queda verificado.
        emailVerificadoEn: usuario.emailVerificadoEn ?? new Date(),
        // Revoca todas las sesiones abiertas: cualquiera que tenga la cookie
        // vieja (por ejemplo el que robó el acceso) queda fuera.
        sesionVersion: { increment: 1 },
      },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[auth/reset]', error);
    return NextResponse.json({ error: 'Error al restablecer la contraseña' }, { status: 500 });
  }
}