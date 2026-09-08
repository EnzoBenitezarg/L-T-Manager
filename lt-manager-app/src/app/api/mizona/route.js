import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo, getUsuario, getMiembroActivo } from '@/lib/auth';

// GET /api/mizona — agenda y comisiones del miembro activo (todo el negocio si es dueño/admin)
export async function GET() {
  const [usuario, negocio] = await Promise.all([getUsuario(), getNegocioActivo()]);
  if (!usuario || !negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const miembro = await getMiembroActivo(negocio.id);

    const turnos = await prisma.turno.findMany({
      where: {
        negocioId: negocio.id,
        ...(miembro ? { profesionalId: miembro.id } : {}),
      },
      orderBy: { fecha: 'asc' },
      take: 30,
      include: { cliente: true, servicio: true },
    });

    let comisiones = null;
    if (miembro) {
      const pagos = await prisma.pago.findMany({
        where: { negocioId: negocio.id, profesionalId: miembro.id },
        select: { comision: true },
      });
      comisiones = {
        total: pagos.reduce((sum, p) => sum + (Number(p.comision) || 0), 0),
        cantidad: pagos.length,
      };
    }

    return NextResponse.json({
      miembro: miembro ? { id: miembro.id, rol: miembro.rol, color: miembro.color } : null,
      turnos,
      comisiones,
    });
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener tu zona' }, { status: 500 });
  }
}