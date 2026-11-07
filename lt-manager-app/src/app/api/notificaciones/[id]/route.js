import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirNegocio } from '@/lib/apiSegura';

// PATCH /api/notificaciones/[id] — marcar una notificación como leída
export async function PATCH(request, { params }) {
  const ctx = await exigirNegocio();
  if (ctx instanceof Response) return ctx;
  const { usuario, negocio } = ctx;

  try {
    const { id } = await params;
    const notificacion = await prisma.notificacion.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
    });
    if (!notificacion) {
      return NextResponse.json({ error: 'Notificación no encontrada' }, { status: 404 });
    }
    if (notificacion.usuarioId && notificacion.usuarioId !== usuario.id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }
    const actualizada = await prisma.notificacion.update({
      where: { id: notificacion.id },
      data: { leida: true },
    });
    return NextResponse.json(actualizada);
  } catch (error) {
    console.error('notificaciones PATCH id', error);
    return NextResponse.json({ error: 'Error al marcar la notificación' }, { status: 500 });
  }
}
