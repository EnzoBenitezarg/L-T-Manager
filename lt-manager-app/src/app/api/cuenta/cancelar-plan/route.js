import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getUsuario } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// POST /api/cuenta/cancelar-plan
// Da de baja la suscripción. Si hay un período pago vigente, la cuenta sigue
// funcionando hasta planVence y después no renueva; si no hay período vigente,
// el panel queda bloqueado hasta contratar un plan de nuevo. Los datos no se
// borran en ninguno de los dos casos.
export async function POST() {
  const usuario = await getUsuario();
  if (!usuario) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const vence = usuario.planVence ? new Date(usuario.planVence) : null;
  const activoHasta = vence && vence > new Date() ? vence : null;

  if (!usuario.planConfirmado && !usuario.planCanceladoEn) {
    return NextResponse.json({
      ok: true,
      plan: usuario.plan,
      planConfirmado: false,
      canceladoEn: null,
      efectivo: null,
      mensaje: 'La cuenta no tiene un plan activo.',
    });
  }

  if (usuario.planCanceladoEn) {
    return NextResponse.json({
      ok: true,
      plan: usuario.plan,
      planConfirmado: true,
      canceladoEn: usuario.planCanceladoEn,
      efectivo: activoHasta,
      mensaje: 'El plan ya estaba dado de baja.',
    });
  }

  // Con período vigente se respeta hasta el vencimiento; sin período vigente
  // (o ya vencido) se corta el acceso al panel en el momento.
  const data = activoHasta
    ? { planCanceladoEn: new Date() }
    : { plan: 'STARTER', planConfirmado: false, planPendiente: null, planVence: null, planCanceladoEn: null };

  const actualizado = await prisma.usuario.update({
    where: { id: usuario.id },
    data,
    select: { plan: true, planConfirmado: true, planVence: true, planCanceladoEn: true },
  });

  return NextResponse.json({
    ok: true,
    plan: actualizado.plan,
    planConfirmado: actualizado.planConfirmado,
    canceladoEn: actualizado.planCanceladoEn,
    efectivo: activoHasta,
  });
}
