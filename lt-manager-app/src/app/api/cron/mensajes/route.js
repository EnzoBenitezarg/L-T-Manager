import { NextResponse } from 'next/server';
import { ejecutarAutomatizacionesDeTodos } from '@/lib/jobs';
import { cronAutorizado } from '@/lib/cron';

export const dynamic = 'force-dynamic';

// POST /api/cron/mensajes — corrida diaria de las automatizaciones de todos los
// negocios (recordatorios, cumpleaños, parte diario, cierre de caja, reactivación).
// Idempotente por día/negocio (vía ultimosJobs). Programado en vercel.json a las 12 UTC.
export async function POST(request) {
  const rechazo = cronAutorizado(request);
  if (rechazo) return rechazo;

  try {
    const { porNegocio, totales } = await ejecutarAutomatizacionesDeTodos();
    return NextResponse.json({ ok: true, porNegocio, totales });
  } catch (error) {
    console.error('Error en cron /api/cron/mensajes:', error);
    return NextResponse.json({ error: 'Error al correr las automatizaciones' }, { status: 500 });
  }
}

// Los cron de Vercel llaman con GET.
export const GET = POST;
