import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirNegocio } from '@/lib/apiSegura';

// GET /api/notificaciones — últimas 20 del negocio activo + contador sin leer
export async function GET() {
  const ctx = await exigirNegocio();
  if (ctx instanceof Response) return ctx;
  const { usuario, negocio } = ctx;

  try {
    const where = {
      negocioId: negocio.id,
      OR: [{ usuarioId: null }, { usuarioId: usuario.id }],
    };
    const [notificaciones, noLeidas] = await Promise.all([
      prisma.notificacion.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      prisma.notificacion.count({ where: { ...where, leida: false } }),
    ]);
    return NextResponse.json({ notificaciones, noLeidas });
  } catch (error) {
    console.error('notificaciones GET', error);
    return NextResponse.json({ error: 'Error al obtener notificaciones' }, { status: 500 });
  }
}

// PATCH /api/notificaciones — marcar todas como leídas
export async function PATCH() {
  const ctx = await exigirNegocio();
  if (ctx instanceof Response) return ctx;
  const { usuario, negocio } = ctx;

  try {
    await prisma.notificacion.updateMany({
      where: {
        negocioId: negocio.id,
        leida: false,
        OR: [{ usuarioId: null }, { usuarioId: usuario.id }],
      },
      data: { leida: true },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('notificaciones PATCH', error);
    return NextResponse.json({ error: 'Error al marcar notificaciones' }, { status: 500 });
  }
}
