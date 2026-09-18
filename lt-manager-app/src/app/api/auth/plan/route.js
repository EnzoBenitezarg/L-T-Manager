import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getUsuario } from '@/lib/auth';
import { TIPOS } from '@/lib/permisos';
import { PLANES, planPorKey, puedeEntrarAlPanel } from '@/lib/planes';
import { crearPreferencia, mpConfigurado } from '@/lib/mercadoPago';

const PLANES_VALIDOS = PLANES.map((p) => p.key);

// GET /api/auth/plan — estado del plan del usuario logueado
export async function GET() {
  const usuario = await getUsuario();
  if (!usuario) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  return NextResponse.json({
    plan: usuario.plan,
    planConfirmado: puedeEntrarAlPanel(usuario),
    planPendiente: usuario.planPendiente || null,
    pagosConfigurados: mpConfigurado,
  });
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

    // Todos los planes son pagos. Sin MercadoPago configurado se acepta en modo
    // desarrollo; con MercadoPago se genera la preferencia y se espera el pago.
    if (!mpConfigurado) {
      await prisma.usuario.update({
        where: { id: usuario.id },
        data: {
          plan,
          planConfirmado: true,
          planPendiente: null,
          planPendienteDesde: null,
          planCanceladoEn: null,
        },
      });
      return NextResponse.json({ ok: true, plan, modoDesarrollo: true });
    }

    const elegido = planPorKey(plan);
    const external = `plan:${usuario.id}:${plan}`;
    const pref = await crearPreferencia({
      externalReference: external,
      titulo: `Plan ${elegido.nombre} · L&T Manager`,
      montoPesos: elegido.precioNumero,
      email: usuario.email,
    });
    if (!pref.ok) {
      return NextResponse.json({ error: 'No se pudo iniciar el pago. Intentá de nuevo.' }, { status: 500 });
    }

    await prisma.usuario.update({
      where: { id: usuario.id },
      data: { planPendiente: plan, planPendienteDesde: new Date() },
    });

    return NextResponse.json({ ok: true, requierePago: true, plan, init_point: pref.init_point });
  } catch (error) {
    console.error('plan error', error);
    return NextResponse.json({ error: 'No se pudo guardar el plan' }, { status: 500 });
  }
}
