import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import {
  obtenerPago,
  estadoPago,
  verificarFirmaWebhook,
  mpFirmaConfigurada,
  MP_METODO,
} from '@/lib/mercadoPago';
import { planPorKey, DIAS_VENTANA_PLAN } from '@/lib/planes';

// Cuánto tiempo vale una intención de compra: `POST /api/auth/plan` guarda
// planPendiente y recién ahí manda al checkout. Pasada la ventana, el pago ya
// no corresponde a algo que el usuario estaba haciendo en ese momento.
// Son días y no horas porque transferencias y Rapipago acreditan tarde.
const INTENCION_MAX_EDAD_MS = DIAS_VENTANA_PLAN * 24 * 60 * 60 * 1000;

// Aplica el pago de un plan. La firma del webhook acredita que el aviso lo
// mandó MercadoPago; este bind acredita que el aviso es NUESTRO.
async function confirmarPlan(userId, plan, info) {
  const planInfo = planPorKey(plan);
  if (!planInfo) return 'ref_desconocida';

  const usuario = await prisma.usuario.findUnique({ where: { id: userId } });
  if (!usuario) return 'ref_desconocida';

  // Idempotencia: este pago ya está aplicado como plan de este usuario.
  if (usuario.mpSubscriptionId === info.mpId) return 'ya_aplicado';

  // Sin esta cadena, un pago creado por cualquiera —con un external_reference
  // a nombre de otro— confirmaría un plan que el usuario nunca pidió.
  if (usuario.planPendiente !== plan) return 'intencion_no_coincide';

  const iniciada = usuario.planPendienteDesde ? new Date(usuario.planPendienteDesde).getTime() : 0;
  if (!iniciada || Date.now() - iniciada > INTENCION_MAX_EDAD_MS) {
    // De paso se limpia la preferencia abandonada.
    await prisma.usuario.update({
      where: { id: userId },
      data: { planPendiente: null, planPendienteDesde: null },
    });
    return 'intencion_vencida';
  }

  // Cobró otra cosa que el precio del plan.
  if (info.monto !== planInfo.precioNumero) return 'monto_no_coincide';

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
      mpSubscriptionId: info.mpId,
    },
  });
  return 'plan_confirmado';
}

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

    // Sin secreto no hay forma de distinguir un aviso real de uno forjado: se
    // rechaza en vez de tocar planes a ciegas. A diferencia de los cron, esto no
    // se afloja en desarrollo: acá el premio de aceptar un aviso falso es un
    // plan gratis, y el secreto ya está en el .env local.
    if (!mpFirmaConfigurada) {
      console.error('Webhook MercadoPago: falta MERCADOPAGO_WEBHOOK_SECRET');
      return NextResponse.json({ error: 'Webhook no configurado' }, { status: 503 });
    }

    const firma = verificarFirmaWebhook({
      dataId: pagoId,
      requestId: request.headers.get('x-request-id'),
      firma: request.headers.get('x-signature'),
    });
    if (!firma.ok) {
      console.warn('Webhook MercadoPago: firma rechazada', firma.motivo, pagoId);
      return NextResponse.json({ error: 'Firma inválida' }, { status: 401 });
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
      resultado = userId ? await confirmarPlan(userId, plan, info) : 'ref_desconocida';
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
        // Red de seguridad: el `!turno.pago` de arriba ya evita el doble cobro
        // cuando el aviso se repite, pero si un mismo pago llegara a
        // registrarse en dos turnos distintos dejaría la caja contada dos
        // veces. Se corta acá.
        const yaRegistrado = await prisma.pago.findFirst({
          where: { mpPaymentId: info.mpId },
          select: { id: true },
        });
        if (yaRegistrado) {
          resultado = 'pago_ya_registrado';
        } else {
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
        }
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