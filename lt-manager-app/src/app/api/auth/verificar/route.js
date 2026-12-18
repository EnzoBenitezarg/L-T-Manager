import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getUsuario } from '@/lib/auth';
import { verificarTokenEmail } from '@/lib/tokens';
import { puedeConfirmar, emailVerificado } from '@/lib/identidad';

const MOTIVOS = {
  INVALIDO: [400, 'El link es inválido o venció. Pedí uno nuevo desde tu cuenta.'],
  SIN_SESION: [401, 'Ingresá a tu cuenta y volvé a abrir este link.'],
  OTRA_CUENTA: [403, 'Este link es de otra cuenta. Cerrá sesión e ingresá con la del email que lo recibió.'],
};

// POST /api/auth/verificar — { token }
export async function POST(request) {
  try {
    const { token } = await request.json();
    const usuario = await getUsuario();
    const resultado = puedeConfirmar(verificarTokenEmail(token), usuario);
    if (resultado !== 'OK') {
      const [status, error] = MOTIVOS[resultado];
      return NextResponse.json({ error, codigo: resultado }, { status });
    }
    if (!emailVerificado(usuario)) {
      await prisma.usuario.update({ where: { id: usuario.id }, data: { emailVerificadoEn: new Date() } });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[auth/verificar]', error);
    return NextResponse.json({ error: 'No pudimos confirmar el email' }, { status: 500 });
  }
}
