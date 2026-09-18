import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { obtenerPago, estadoPago, MP_METODO } from '@/lib/mercadoPago';
import { PLANES } from '@/lib/planes';

// POST /api/webhooks/mercadopago — notificación de pago (IPN)
// MercadoPago envía { type: "payment", data: { id } } cuando un pago cambia estado.
// Acá solo se confirma lo que ya estaba pendiente; no se lee el cuerpo como fuente de verdad.
export async function POST(request) {
  try {
    const body = await request.json();
    const pagoId = body?.data?.id || body?.id;
    if (!pagoId) {
      return NextResponse.json({ error: 'Falta el id del pago' }, { status: 400 });
    }

    const pago = await obtenerPago(pagoId);
    const info = estadoPago(pago);
    if (info.estado !== 'APPROVED') {
      // Los pagos rechazados o en proceso no modifican estado del negocio.
      return NextResponse.json({ ok: true, estado: info.estado });
    }

    const ref = info.externalReference;
    let resultado = 'ignorado';

    // ── Pago del plan (suscripción SaaS) ──────────────────────────────
    // external_reference: "plan:<userId>:<plan>"
    if (ref && ref.startsWith('plan:')) {
      const [, userIdStr, plan] = ref.split(':');
      const userId = Number(userIdStr);
      if (userId && PLANES.some((p) => p.key === plan)) {
        const vence = new Date();
        vence.setMonth(vence.getMonth() + 1);
        await prisma.usuario.update({
          where: { id: userId },
          data: {
            plan,
            planConfirmado: true,
            planPendiente: null,
            planPendienteDesde: null,
            planVence: vence,
            planCanceladoEn: null,
            mpSubscriptionId: String(pagoId),
          },
        });
        resultado = 'plan_confirmado';
      }
    }

    // ── Cobro de un turno (pago del cliente final por WhatsApp/panel) ─
    // external_reference: "turno:<turnoId>"
    if (ref && ref.startsWith('turno:')) {
      const turnoId = Number(ref.split(':')[1]);
      const turno = await prisma.turno.findUnique({
        where: { id: turnoId },
        include: {
          pago: true,
          servicio: true,
          profesional: true,
        },
      });
      if (turno && !turno.pago) {
        await prisma.$transaction([
          prisma.pago.create({
            data: {
              monto: info.monto || Number(turno.servicio.precio),
              metodo: MP_METODO,
              mpPaymentId: info.mpId,
              negocioId: turno.negocioId,
              turnoId: turno.id,
              profesionalId: turno.profesionalId || null,
              comision: turno.profesionalId
                ? (Number(turno.servicio.precio) * Number(turno.profesional.porcentajeComision || 0)) / 100
                : 0,
            },
          }),
          prisma.turno.update({
            where: { id: turno.id },
            data: { estado: 'COMPLETADO', confirmado: true },
          }),
        ]);
        resultado = 'turno_cobrado';
      } else {
        resultado = 'turno_ya_cobrado';
      }
    }

    return NextResponse.json({ ok: true, resultado });
  } catch (error) {
    console.error('Webhook MercadoPago error', error);
    return NextResponse.json({ error: 'Error procesando el webhook' }, { status: 500 });
  }
}