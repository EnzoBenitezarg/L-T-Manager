import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getUsuario } from '@/lib/auth';
import { esAdmin } from '@/lib/admin';

const ESTADOS_VALIDOS = new Set(['NUEVO', 'EN_CURSO', 'RESUELTO']);
const MAX_RESPUESTA = 1500;

// PATCH /api/feedback/[id] — actualiza un ticket de soporte (estado y/o
// respuesta). Solo el creador (esAdmin, verificado en el servidor).
export async function PATCH(request, { params }) {
  try {
    const usuario = await getUsuario();
    if (!usuario) {
      return NextResponse.json({ error: 'No hay sesión' }, { status: 401 });
    }
    if (!esAdmin(usuario)) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    const { id } = await params;
    const ticketId = Number(id);
    if (!Number.isInteger(ticketId) || ticketId <= 0) {
      return NextResponse.json({ error: 'Ticket inválido' }, { status: 400 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'El cuerpo de la solicitud no es válido' },
        { status: 400 }
      );
    }

    const tieneEstado = body.estado !== undefined && body.estado !== null;
    const tieneRespuesta = body.respuesta !== undefined && body.respuesta !== null;
    if (!tieneEstado && !tieneRespuesta) {
      return NextResponse.json(
        { error: 'Enviá al menos un campo: estado o respuesta' },
        { status: 400 }
      );
    }

    const data = {};
    if (tieneEstado) {
      const estado = String(body.estado).trim().toUpperCase();
      if (!ESTADOS_VALIDOS.has(estado)) {
        return NextResponse.json(
          { error: 'Estado inválido. Usá NUEVO, EN_CURSO o RESUELTO' },
          { status: 400 }
        );
      }
      data.estado = estado;
    }
    if (tieneRespuesta) {
      const respuesta = String(body.respuesta).trim();
      if (respuesta.length > MAX_RESPUESTA) {
        return NextResponse.json(
          { error: `La respuesta es demasiado larga (máx ${MAX_RESPUESTA} caracteres)` },
          { status: 400 }
        );
      }
      data.respuesta = respuesta || null;
    }

    const ticket = await prisma.feedback.findUnique({ where: { id: ticketId } });
    if (!ticket) {
      return NextResponse.json({ error: 'Ticket no encontrado' }, { status: 404 });
    }

    const actualizado = await prisma.feedback.update({
      where: { id: ticket.id },
      data,
      select: {
        id: true,
        tipo: true,
        estado: true,
        mensaje: true,
        ruta: true,
        respuesta: true,
        creadoEn: true,
        negocio: { select: { nombre: true } },
      },
    });

    await prisma.auditoria.create({
      data: {
        accion: 'FEEDBACK_ACTUALIZADO',
        detalle: `Ticket #${ticket.id}:${
          data.estado ? ` estado ${data.estado}` : ''
        }${data.respuesta !== undefined ? ' respuesta guardada' : ''}`,
        negocioId: ticket.negocioId,
        usuarioId: usuario.id,
      },
    });

    return NextResponse.json({
      ok: true,
      ticket: {
        ...actualizado,
        negocioNombre: actualizado.negocio?.nombre || '',
      },
    });
  } catch (error) {
    console.error('[feedback/[id]]', error);
    return NextResponse.json(
      { error: 'No se pudo actualizar el ticket' },
      { status: 500 }
    );
  }
}