import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { obtenerSlotsLibres } from '@/lib/agenda';

async function negocioPublico(id) {
  return prisma.negocio.findFirst({ where: { id: Number(id), publico: true } });
}

// GET /api/publico/[negocioId]/disponibilidad?servicioId=&fecha=YYYY-MM-DD
export async function GET(request, { params }) {
  try {
    const { negocioId } = await params;
    const url = new URL(request.url);
    const servicioId = url.searchParams.get('servicioId');
    const fecha = url.searchParams.get('fecha');

    if (!servicioId || !fecha) {
      return NextResponse.json({ error: 'Faltan servicioId y fecha' }, { status: 400 });
    }

    const negocio = await negocioPublico(negocioId);
    if (!negocio) {
      return NextResponse.json({ error: 'Negocio no encontrado o sin reservas online' }, { status: 404 });
    }

    const slots = await obtenerSlotsLibres({ negocioId: negocio.id, servicioId, fecha });
    return NextResponse.json({ slots });
  } catch (error) {
    console.error('publico/disponibilidad error', error);
    return NextResponse.json({ error: 'Error al consultar disponibilidad' }, { status: 500 });
  }
}