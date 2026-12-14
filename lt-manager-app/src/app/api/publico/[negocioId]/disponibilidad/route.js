import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { cargarAgenda, libresEnFecha, serviciosPedidos, duracionDe } from '@/lib/agenda';
import { negocioPublico } from '@/lib/reservasPublicas';

// GET /api/publico/[negocioId]/disponibilidad?servicios=1,2&fecha=YYYY-MM-DD&profesionalId=
// (servicioId= sigue andando). Horas libres de ese día; sin profesionalId = con cualquiera.
export async function GET(request, { params }) {
  try {
    const { negocioId } = await params;
    const url = new URL(request.url);
    const ids = (url.searchParams.get('servicios') || url.searchParams.get('servicioId') || '').split(',');
    const fecha = url.searchParams.get('fecha');
    const profesionalId = url.searchParams.get('profesionalId') || null;
    if (!ids[0] || !/^\d{4}-\d{2}-\d{2}$/.test(fecha || '')) {
      return NextResponse.json({ error: 'Faltan el servicio y la fecha' }, { status: 400 });
    }

    const negocio = await negocioPublico(negocioId);
    if (!negocio) {
      return NextResponse.json({ error: 'Negocio no encontrado o sin reservas online' }, { status: 404 });
    }
    const servicios = await serviciosPedidos(prisma, negocio.id, ids);
    if (!servicios.length) return NextResponse.json({ slots: [] });

    const agenda = await cargarAgenda(prisma, negocio.id, fecha, fecha);
    const { libres } = libresEnFecha(agenda, fecha, { duracion: duracionDe(servicios), profesionalId });
    return NextResponse.json({ slots: libres.map((l) => l.hora) });
  } catch (error) {
    console.error('publico/disponibilidad error', error);
    return NextResponse.json({ error: 'Error al consultar disponibilidad' }, { status: 500 });
  }
}
