import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getUsuario } from '@/lib/auth';
import { TIPOS } from '@/lib/permisos';

// GET /api/cuenta/reservas — reservas del cliente logueado (multi-negocio)
export async function GET() {
  const usuario = await getUsuario();
  if (!usuario) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  if (usuario.tipo !== TIPOS.CLIENTE) {
    return NextResponse.json({ error: 'Esta API es solo para cuentas de cliente' }, { status: 403 });
  }

  try {
    const turnos = await prisma.turno.findMany({
      where: { cliente: { usuarioId: usuario.id } },
      include: {
        negocio: { select: { id: true, nombre: true, rubro: true } },
        servicio: { select: { id: true, nombre: true, precio: true, duracion: true } },
      },
      orderBy: { fecha: 'desc' },
    });
    return NextResponse.json(turnos);
  } catch (error) {
    console.error('cuenta/reservas error', error);
    return NextResponse.json({ error: 'Error al obtener las reservas' }, { status: 500 });
  }
}