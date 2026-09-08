import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getUsuario } from '@/lib/auth';
import { TIPOS } from '@/lib/permisos';

// PATCH /api/cuenta/reservas/[id] — cancelar una reserva propia (solo PENDIENTE a futuro)
export async function PATCH(request, { params }) {
  const usuario = await getUsuario();
  if (!usuario) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  if (usuario.tipo !== TIPOS.CLIENTE) {
    return NextResponse.json({ error: 'Esta API es solo para cuentas de cliente' }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  if (body?.estado !== 'CANCELADO') {
    return NextResponse.json({ error: 'Acción no permitida' }, { status: 400 });
  }

  try {
    const turno = await prisma.turno.findFirst({
      where: {
        id: Number(id),
        cliente: { usuarioId: usuario.id },
        estado: 'PENDIENTE',
        fecha: { gte: new Date() },
      },
    });
    if (!turno) {
      return NextResponse.json(
        { error: 'No se encontró la reserva o ya no se puede cancelar' },
        { status: 404 }
      );
    }

    await prisma.turno.update({
      where: { id: turno.id },
      data: { estado: 'CANCELADO' },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('cuenta/reservas/[id] error', error);
    return NextResponse.json({ error: 'Error al cancelar la reserva' }, { status: 500 });
  }
}