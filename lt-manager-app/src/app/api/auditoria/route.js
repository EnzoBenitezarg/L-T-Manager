import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo, getUsuario, getMiembroActivo } from '@/lib/auth';
import { esAdminDeNegocio } from '@/lib/permisos';

// GET /api/auditoria — últimos eventos del negocio activo
export async function GET() {
  const [usuario, negocio] = await Promise.all([getUsuario(), getNegocioActivo()]);
  if (!usuario || !negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  const miembro = await getMiembroActivo(negocio.id);
  if (!esAdminDeNegocio(usuario, negocio, miembro)) {
    return NextResponse.json({ error: 'No tenés permisos para ver la auditoría' }, { status: 403 });
  }
  try {
    const registros = await prisma.auditoria.findMany({
      where: { negocioId: negocio.id },
      orderBy: { creadoEn: 'desc' },
      take: 100,
      include: { usuario: { select: { email: true, nombre: true } } },
    });
    return NextResponse.json(registros);
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener la auditoría' }, { status: 500 });
  }
}