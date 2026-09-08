import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getUsuario } from '@/lib/auth';
import { TIPOS } from '@/lib/permisos';

const PLANES_VALIDOS = ['STARTER', 'PYME', 'EMPRESA'];

// GET /api/auth/plan — estado del plan del usuario logueado
export async function GET() {
  const usuario = await getUsuario();
  if (!usuario) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  return NextResponse.json({ plan: usuario.plan, planConfirmado: usuario.planConfirmado });
}

// POST /api/auth/plan — el usuario elige su plan (primer ingreso)
export async function POST(request) {
  try {
    const usuario = await getUsuario();
    if (!usuario) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });

    if (usuario.tipo !== TIPOS.NEGOCIO) {
      return NextResponse.json({ error: 'Solo las cuentas de negocio eligen plan' }, { status: 400 });
    }

    const body = await request.json();
    const plan = body.plan;
    if (!PLANES_VALIDOS.includes(plan)) {
      return NextResponse.json({ error: 'Plan inválido' }, { status: 400 });
    }

    await prisma.usuario.update({
      where: { id: usuario.id },
      data: { plan, planConfirmado: true },
    });

    return NextResponse.json({ ok: true, plan });
  } catch (error) {
    console.error('plan error', error);
    return NextResponse.json({ error: 'No se pudo guardar el plan' }, { status: 500 });
  }
}