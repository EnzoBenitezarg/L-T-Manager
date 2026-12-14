import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { cronAutorizado } from '@/lib/cron';
import { expirarSeniasPendientes, MINUTOS_SENA_PROMESA } from '@/lib/turnos';
import { DIAS_VENTANA_PLAN } from '@/lib/planes';

export const dynamic = 'force-dynamic';

const DIAS_AVISO = 7;

// Devuelve solo los datos necesarios para el aviso: email, plan y fechas.
function resumen(usuario) {
  return {
    email: usuario.email,
    plan: usuario.plan,
    planVence: usuario.planVence,
    cancelado: Boolean(usuario.planCanceladoEn),
  };
}

// POST /api/cron/vencimientos — revisa los planes de usuario por vencer
// (próximos 7 días), los ya vencidos y las pruebas gratis por vencer.
// Programado en vercel.json a las 9 UTC.
//
// Por ahora SOLO cuenta y devuelve los listados; no envía emails. Cuando el flujo
// de avisos por Resend esté cableado (otro agente mantiene src/lib/email.js), los
// envíos irían acá abajo, por ejemplo:
//   const { enviar } = await import('@/lib/email');
//   for (const u of porVencer7dias) await enviar({ to: u.email, asunto: 'Tu plan vence pronto', ... });
//   for (const u of vencidos) await enviar({ to: u.email, asunto: 'Tu plan venció', ... });
//   for (const u of trialsPorVencer) await enviar({ to: u.email, asunto: 'Tu prueba termina pronto', ... });
export async function POST(request) {
  const rechazo = cronAutorizado(request);
  if (rechazo) return rechazo;

  try {
    const ahora = new Date();
    const finVentana = new Date(ahora.getTime() + DIAS_AVISO * 24 * 60 * 60 * 1000);

    // Señas promesa vencidas (reservas WEB sin confirmar): se cancelan solas
    // y liberan el slot. updateMany atómico: nunca pisa un turno que el
    // negocio haya confirmado en el medio.
    const seniasExpiradas = await expirarSeniasPendientes({ ahora });

    const [porVencer7dias, vencidos, trialsPorVencer, seniasPendientes] = await Promise.all([
      // Planes pagos (no trial) que vencen en los próximos 7 días.
      prisma.usuario.findMany({
        where: {
          planConfirmado: true,
          planTrial: false,
          planVence: { gt: ahora, lte: finVentana },
        },
        select: { email: true, plan: true, planVence: true, planCanceladoEn: true },
        orderBy: { planVence: 'asc' },
      }),
      // Planes pagos ya vencidos (incluye quienes entraron por trial y después pagaron).
      prisma.usuario.findMany({
        where: {
          planConfirmado: true,
          planVence: { lt: ahora },
        },
        select: { email: true, plan: true, planVence: true, planCanceladoEn: true },
        orderBy: { planVence: 'asc' },
      }),
      // Pruebas gratis (planTrial) cuyo trial termina en los próximos 7 días.
      prisma.usuario.findMany({
        where: {
          planConfirmado: true,
          planTrial: true,
          planVence: { gt: ahora, lte: finVentana },
        },
        select: { email: true, plan: true, planVence: true, planCanceladoEn: true },
        orderBy: { planVence: 'asc' },
      }),
      // Señas promesa todavía vivas (por si el negocio quiere auditar).
      prisma.turno.findMany({
        where: {
          estado: 'PENDIENTE',
          origen: 'WEB',
          senia: { gt: 0 },
          confirmado: false,
        },
        select: { id: true, negocioId: true, fecha: true, creadoEn: true, senia: true },
        orderBy: { creadoEn: 'asc' },
        take: 50,
      }),
    ]);

    // Limpieza de intenciones de pago abandonadas: si nadie acreditó dentro de
    // la ventana de activación, el estado queda obsoleto para siempre.
    const limitePendiente = new Date(ahora.getTime() - DIAS_VENTANA_PLAN * 24 * 60 * 60 * 1000);
    const pendientesLimpiados = await prisma.usuario.updateMany({
      where: { planPendiente: { not: null }, planPendienteDesde: { lt: limitePendiente } },
      data: { planPendiente: null, planPendienteDesde: null },
    });

    return NextResponse.json({
      ok: true,
      seniasExpiradas,
      minutosSeniaPromesa: MINUTOS_SENA_PROMESA,
      seniasPendientes,
      pendientesLimpiados: pendientesLimpiados.count,
      porVencer7dias: porVencer7dias.map(resumen),
      vencidos: vencidos.map(resumen),
      trialsPorVencer: trialsPorVencer.map(resumen),
    });
  } catch (error) {
    console.error('Error en cron /api/cron/vencimientos:', error);
    return NextResponse.json({ error: 'Error al revisar vencimientos' }, { status: 500 });
  }
}

// Los cron de Vercel llaman con GET.
export const GET = POST;
