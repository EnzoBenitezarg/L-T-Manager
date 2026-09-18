import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';
import { crearPreferencia, mpConfigurado } from '@/lib/mercadoPago';

// POST /api/cobros/mp-link — genera un link de pago MercadoPago para un turno.
// body: { turnoId }
// Devuelve { ok:true, init_point } para redirigir o difundir por WhatsApp.
export async function POST(request) {
  const ctx = await exigirModulo('cobros');
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  if (!mpConfigurado) {
    return NextResponse.json({ error: 'MercadoPago no está configurado', motivo: 'SIN_CONFIGURAR' }, { status: 400 });
  }
  try {
    const body = await request.json();
    const { turnoId } = body;
    if (!turnoId) return NextResponse.json({ error: 'Falta el turno' }, { status: 400 });

    const turno = await prisma.turno.findFirst({
      where: { id: Number(turnoId), negocioId: negocio.id, pago: null },
      include: { cliente: true, servicio: true },
    });
    if (!turno) return NextResponse.json({ error: 'Turno no encontrado o ya cobrado' }, { status: 404 });
    if (!turno.servicio) return NextResponse.json({ error: 'El turno no tiene servicio' }, { status: 400 });

    const monto = Number(turno.servicio.precio) - Number(turno.senia || 0);
    if (monto <= 0) return NextResponse.json({ error: 'El turno no tiene saldo a pagar' }, { status: 400 });

    const pref = await crearPreferencia({
      externalReference: `turno:${turno.id}`,
      titulo: turno.servicio.nombre,
      montoPesos: monto,
      email: turno.cliente?.email || undefined,
      urlRetorno: `${process.env.APP_URL || 'http://localhost:3000'}/cobros?mp=retorno`,
    });
    if (!pref.ok) {
      return NextResponse.json({ error: 'No se pudo generar el link de pago' }, { status: 500 });
    }

    const texto = turno.cliente?.telefono
      ? `Hola ${turno.cliente.nombre}! Te dejamos el link para pagar tu turno de *${turno.servicio.nombre}* ($${monto}).\n${pref.init_point}`
      : null;

    return NextResponse.json({
      ok: true,
      init_point: pref.init_point,
      monto,
      mensajeWhatsApp: texto,
    });
  } catch (error) {
    console.error('mp-link error', error);
    return NextResponse.json({ error: 'Error al generar el link de pago' }, { status: 500 });
  }
}