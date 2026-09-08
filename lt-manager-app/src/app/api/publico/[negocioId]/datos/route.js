import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { parseConfig } from '@/lib/negocioConfig';

// Devuelve el negocio si está habilitado para reservas online (publico)
async function negocioPublico(id) {
  return prisma.negocio.findFirst({ where: { id: Number(id), publico: true } });
}

// GET /api/publico/[negocioId]/datos — info + servicios + horarios de un negocio público
export async function GET(request, { params }) {
  try {
    const { negocioId } = await params;
    const negocio = await negocioPublico(negocioId);
    if (!negocio) {
      return NextResponse.json({ error: 'Negocio no encontrado o sin reservas online' }, { status: 404 });
    }

    const [servicios, horarios] = await Promise.all([
      prisma.servicio.findMany({ where: { negocioId: negocio.id }, orderBy: { nombre: 'asc' } }),
      prisma.horario.findMany({ where: { negocioId: negocio.id }, orderBy: { diaSemana: 'asc' } }),
    ]);

    return NextResponse.json({
      negocio: {
        id: negocio.id,
        nombre: negocio.nombre,
        rubro: negocio.rubro,
        logo: negocio.logo,
        branding: parseConfig(negocio.config).branding,
      },
      servicios,
      horarios,
    });
  } catch (error) {
    console.error('publico/datos error', error);
    return NextResponse.json({ error: 'Error al obtener el negocio' }, { status: 500 });
  }
}