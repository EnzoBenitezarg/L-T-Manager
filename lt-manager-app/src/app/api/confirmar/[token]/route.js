import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/confirmar/[token] — información pública de un turno para confirmar/cancelar
export async function GET(request, { params }) {
  try {
    const { token } = await params;
    const turno = await prisma.turno.findFirst({
      where: { tokenConfirmacion: String(token) },
      include: {
        negocio: true,
        servicio: true,
        cliente: true,
      },
    });
    if (!turno) {
      return NextResponse.json({ error: 'Link de turno no válido o expirado' }, { status: 404 });
    }
    return NextResponse.json({
      ok: true,
      turno: {
        id: turno.id,
        negocio: turno.negocio.nombre,
        rubro: turno.negocio.rubro,
        servicio: turno.servicio?.nombre,
        precio: turno.servicio?.precio,
        cliente: turno.cliente?.nombre,
        fecha: turno.fecha,
        estado: turno.estado,
        confirmado: turno.confirmado,
        senia: turno.senia,
        origen: turno.origen,
      },
    });
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener el turno' }, { status: 500 });
  }
}

// POST /api/confirmar/[token] — { accion: 'confirmar' | 'cancelar', telefono: '1234' }
// Cancelar requiere verificar los últimos 4 dígitos del teléfono del turno, para
// evitar que cualquiera que reciba el link (reenviado por WhatsApp) anule un turno ajeno.
export async function POST(request, { params }) {
  try {
    const { token } = await params;
    const body = await request.json();
    const { accion } = body;

    const turno = await prisma.turno.findFirst({
      where: { tokenConfirmacion: String(token) },
      include: { cliente: true },
    });
    if (!turno) {
      return NextResponse.json({ error: 'Link de turno no válido o expirado' }, { status: 404 });
    }
    // Un turno completado, cancelado o con no-show no se puede modificar desde el link
    if (['COMPLETADO', 'CANCELADO', 'NO_SHOW'].includes(turno.estado)) {
      return NextResponse.json({ error: 'Este turno ya fue resuelto' }, { status: 400 });
    }

    if (accion === 'cancelar') {
      const telefonoGuardado = String(turno.cliente?.telefono || '').replace(/\D/g, '');
      const telefonoIngresado = String(body.telefono || '').replace(/\D/g, '');
      if (!telefonoIngresado || telefonoIngresado.length < 4 || !telefonoGuardado.endsWith(telefonoIngresado)) {
        return NextResponse.json(
          { error: 'El teléfono no coincide con el de la reserva' },
          { status: 403 }
        );
      }
      await prisma.turno.update({
        where: { id: turno.id },
        data: { estado: 'CANCELADO', confirmado: false, confirmadoEn: null },
      });
      return NextResponse.json({ ok: true, accion });
    }

    if (accion === 'confirmar') {
      await prisma.turno.update({
        where: { id: turno.id },
        data: { confirmado: true, confirmadoEn: new Date() },
      });
      return NextResponse.json({ ok: true, accion });
    }

    return NextResponse.json({ error: 'Acción no válida' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: 'Error al procesar el turno' }, { status: 500 });
  }
}