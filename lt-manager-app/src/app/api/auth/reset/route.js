import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { verificarTokenReset } from '@/lib/tokens';

export async function POST(request) {
  try {
    const body = await request.json();
    const { token, password } = body;
    const dato = verificarTokenReset(token);
    if (!dato) return NextResponse.json({ error: 'El link es inválido o expiró' }, { status: 400 });
    if (!password || typeof password !== 'string' || password.length < 6) {
      return NextResponse.json({ error: 'La contraseña debe tener al menos 6 caracteres' }, { status: 400 });
    }
    const usuario = await prisma.usuario.findUnique({ where: { email: dato.email } });
    if (!usuario) return NextResponse.json({ error: 'El link es inválido o expiró' }, { status: 400 });
    await prisma.usuario.update({
      where: { email: dato.email },
      data: { password: await hashPassword(password) },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: 'Error al restablecer la contraseña' }, { status: 500 });
  }
}