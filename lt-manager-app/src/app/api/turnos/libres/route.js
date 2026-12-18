import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';
import { cargarAgenda, huecosEnFecha, libresEnFecha } from '@/lib/agenda';

// GET /api/turnos/libres?fecha=YYYY-MM-DD[&duracion=30][&profesionalId=1]
// Para el panel, no para la página pública: no aplica anticipación ni margen.
//   huecos  ratos del día sin nadie
//   libres  horas en las que entra un turno de `duracion` minutos
export async function GET(request) {
  const ctx = await exigirModulo('turnos');
  if (ctx instanceof Response) return ctx;
  try {
    const { searchParams } = new URL(request.url);
    const fecha = searchParams.get('fecha') || '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return NextResponse.json({ error: 'Fecha inválida' }, { status: 400 });
    const duracion = Number(searchParams.get('duracion')) || 0;
    const profesionalId = Number(searchParams.get('profesionalId')) || null;

    const agenda = await cargarAgenda(prisma, ctx.negocio.id, fecha, fecha);
    const { estado, libres } = duracion
      ? libresEnFecha(agenda, fecha, { duracion, profesionalId, publico: false })
      : { libres: [] };
    return NextResponse.json({ estado, libres: libres.map((l) => l.hora), huecos: huecosEnFecha(agenda, fecha) });
  } catch (error) {
    console.error('[turnos/libres]', error);
    return NextResponse.json({ error: 'No se pudieron calcular los horarios' }, { status: 500 });
  }
}
