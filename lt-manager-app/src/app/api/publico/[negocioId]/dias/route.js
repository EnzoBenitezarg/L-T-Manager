import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { cargarAgenda, resumenDias, serviciosPedidos, duracionDe } from '@/lib/agenda';
import { fechaLocal } from '@/lib/disponibilidad';
import { negocioPublico } from '@/lib/reservasPublicas';

// Hasta 90 días (el máximo que puede elegir el dueño), con una sola tanda de consultas.
const TOPE_DIAS = 91;

// GET /api/publico/[negocioId]/dias?servicios=1,2&profesionalId=
// Estado de cada día que se puede reservar (LIBRE, LLENO, CERRADO, FUERA) y el
// primer horario libre, para el botón "Lo más pronto".
export async function GET(request, { params }) {
  try {
    const { negocioId } = await params;
    const url = new URL(request.url);
    const ids = (url.searchParams.get('servicios') || '').split(',');
    const profesionalId = url.searchParams.get('profesionalId') || null;

    const negocio = await negocioPublico(negocioId);
    if (!negocio) {
      return NextResponse.json({ error: 'Negocio no encontrado o sin reservas online' }, { status: 404 });
    }
    const servicios = await serviciosPedidos(prisma, negocio.id, ids);
    if (!servicios.length) return NextResponse.json({ error: 'Elegí un servicio' }, { status: 400 });

    const hoy = new Date();
    const desde = fechaLocal(hoy);
    const fin = new Date(hoy);
    fin.setDate(fin.getDate() + TOPE_DIAS - 1);
    const agenda = await cargarAgenda(prisma, negocio.id, desde, fechaLocal(fin));
    // Hoy + los días adelante que permite el dueño.
    const cantidad = Math.min(TOPE_DIAS, agenda.reglas.diasMax + 1);
    const dias = resumenDias(agenda, desde, cantidad, { duracion: duracionDe(servicios), profesionalId });
    const primero = dias.find((d) => d.estado === 'LIBRE');
    return NextResponse.json({
      dias,
      proximo: primero ? { fecha: primero.fecha, hora: primero.primera } : null,
    });
  } catch (error) {
    console.error('publico/dias error', error);
    return NextResponse.json({ error: 'Error al consultar los días' }, { status: 500 });
  }
}
