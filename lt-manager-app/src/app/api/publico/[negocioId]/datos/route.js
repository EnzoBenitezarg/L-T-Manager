import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { parseConfig } from '@/lib/negocioConfig';
import { negocioPublico } from '@/lib/reservasPublicas';

// GET /api/publico/[negocioId]/datos — info + servicios + horarios de un negocio público
export async function GET(request, { params }) {
  try {
    const { negocioId } = await params;
    const negocio = await negocioPublico(negocioId);
    if (!negocio) {
      return NextResponse.json({ error: 'Negocio no encontrado o sin reservas online' }, { status: 404 });
    }

    const [servicios, horarios, formulario] = await Promise.all([
      prisma.servicio.findMany({ where: { negocioId: negocio.id }, orderBy: { nombre: 'asc' } }),
      prisma.horario.findMany({ where: { negocioId: negocio.id }, orderBy: { diaSemana: 'asc' } }),
      prisma.formulario.findFirst({
        where: { negocioId: negocio.id, activo: true },
        select: {
          id: true,
          nombre: true,
          preguntas: {
            orderBy: { id: 'asc' },
            select: { id: true, tipo: true, texto: true, opciones: true, obligatoria: true },
          },
        },
      }),
    ]);

    const configPublica = parseConfig(negocio.config);
    return NextResponse.json({
      negocio: {
        id: negocio.id,
        nombre: negocio.nombre,
        rubro: negocio.rubro,
        logo: negocio.logo,
        branding: configPublica.branding,
      },
      servicios,
      horarios,
      cancelaciones: configPublica.cancelaciones,
      formulario: formulario
        ? {
            id: formulario.id,
            nombre: formulario.nombre,
            preguntas: formulario.preguntas.map((p) => ({
              id: p.id,
              tipo: p.tipo,
              texto: p.texto,
              obligatoria: p.obligatoria,
              opciones: p.opciones ? JSON.parse(p.opciones) : null,
            })),
          }
        : null,
    });
  } catch (error) {
    console.error('publico/datos error', error);
    return NextResponse.json({ error: 'Error al obtener el negocio' }, { status: 500 });
  }
}