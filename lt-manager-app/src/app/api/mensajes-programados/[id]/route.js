import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirAdmin } from '@/lib/apiSegura';

// PATCH /api/mensajes-programados/[id] — cambiar el estado del mensaje
// (PENDIENTE, ENVIADO, OMITIDO o DESCARTADO). ENVIADO setea enviadoEn.
export async function PATCH(request, { params }) {
  const base = await exigirAdmin();
  if (base instanceof Response) return base;
  const { id } = await params;

  const cuerpo = await request.json().catch(() => ({}));
  const estado = String(cuerpo.estado || '').toUpperCase();
  if (!['PENDIENTE', 'ENVIADO', 'OMITIDO', 'DESCARTADO'].includes(estado)) {
    return NextResponse.json(
      { error: 'Estado inválido. Usá PENDIENTE, ENVIADO, OMITIDO o DESCARTADO' },
      { status: 400 }
    );
  }

  const mensaje = await prisma.mensajeProgramado.findFirst({
    where: { id: Number(id), negocioId: base.negocio.id },
  });
  if (!mensaje) {
    return NextResponse.json({ error: 'Mensaje no encontrado' }, { status: 404 });
  }

  const actualizado = await prisma.mensajeProgramado.update({
    where: { id: mensaje.id },
    data: {
      estado,
      enviadoEn: estado === 'ENVIADO' ? new Date() : null,
    },
  });

  // Compatibilidad: al marcar como enviado un recordatorio, registrar en el turno
  // (mismo criterio que el envío manual desde el dashboard).
  if (estado === 'ENVIADO' && mensaje.tipo === 'RECORDATORIO' && mensaje.turnoId) {
    await prisma.turno.updateMany({
      where: { id: mensaje.turnoId, recordatorioEnviadoEn: null },
      data: { recordatorioEnviadoEn: new Date() },
    });
  }

  return NextResponse.json({ ok: true, mensaje: actualizado });
}