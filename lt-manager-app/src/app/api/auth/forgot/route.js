import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { firmaRefreshToken } from '@/lib/tokens';

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    if (!email) return NextResponse.json({ error: 'Ingresá tu email' }, { status: 400 });
    const usuario = await prisma.usuario.findUnique({ where: { email } });
    const token = firmaRefreshToken(usuario ? email : `noexiste-${Date.now()}@invalid.com`);
    return NextResponse.json({ ok: true, link: `/reset/${token}` });
  } catch (error) {
    return NextResponse.json({ error: 'Error al generar el link' }, { status: 500 });
  }
}