import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyPassword, crearSesion } from '@/lib/auth';
import { debeElegirPlan } from '@/lib/planes';
import { ipDe, claveDe, excedido, respuestaLimite } from '@/lib/rateLimit';

// Tope por IP: frena el escaneo masivo de cuentas desde una sola máquina.
const LIMITE_POR_IP = 20;
// Tope por cuenta: frena el credential stuffing sobre un email puntual. Va más
// bajo porque el atacante no tiene por qué respetar la IP.
const LIMITE_POR_CUENTA = 8;

// POST /api/auth/login
export async function POST(request) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email?.trim() || !password) {
      return NextResponse.json({ error: 'Faltan datos requeridos' }, { status: 400 });
    }

    const cuenta = email.trim().toLowerCase();
    const compuertas = [
      { clave: claveDe('login:ip', ipDe(request)), limite: LIMITE_POR_IP },
      { clave: claveDe('login:cuenta', cuenta), limite: LIMITE_POR_CUENTA },
    ];

    // Se consulta antes de tocar la base y antes del bcrypt: no se regala
    // cómputo de verificación a quien ya se pasó.
    const bloqueado = await excedido(compuertas, { contar: false });
    if (bloqueado) return respuestaLimite(bloqueado);

    const usuario = await prisma.usuario.findUnique({
      where: { email: cuenta },
      include: { negocios: { select: { id: true } }, miembros: { select: { activo: true } } },
    });
    if (usuario && !usuario.password) {
      return NextResponse.json(
        { error: 'Esta cuenta usa "Continuar con Google". Ingresá por ahí.', esGoogle: true },
        { status: 401 }
      );
    }
    if (!usuario || !(await verifyPassword(password, usuario.password))) {
      // Cuenta solo el fallo: si contáramos también el acierto, un usuario
      // legítimo que entra y sale de varios dispositivos se quedaría afuera.
      await excedido(compuertas);
      return NextResponse.json({ error: 'Email o contraseña incorrectos' }, { status: 401 });
    }

    await crearSesion(usuario.id);
    return NextResponse.json({ ok: true, tipo: usuario.tipo, planConfirmado: !debeElegirPlan(usuario) });
  } catch (error) {
    console.error('[auth/login]', error);
    return NextResponse.json({ error: 'Error al iniciar sesión' }, { status: 500 });
  }
}
