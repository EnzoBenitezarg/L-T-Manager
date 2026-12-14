import { NextResponse } from 'next/server';
import { purgarVencidos } from '@/lib/rateLimit';
import { cronAutorizado } from '@/lib/cron';

export const dynamic = 'force-dynamic';

// POST /api/cron/mantenimiento — tareas de limpieza que no dependen de un negocio.
// Programado en vercel.json a las 3:15 UTC.
//
// Hoy solo purga los contadores de rate limit vencidos. La tabla se autorrenueva
// por ventanas, así que las filas viejas no estorban: la razón de borrarlas es
// que la tabla no crezca sin control si este cron deja de correr.
export async function POST(request) {
  const rechazo = cronAutorizado(request);
  if (rechazo) return rechazo;

  try {
    const borrados = await purgarVencidos();
    return NextResponse.json({ ok: true, rateLimitBorrados: borrados });
  } catch (error) {
    console.error('Error en cron /api/cron/mantenimiento:', error);
    return NextResponse.json({ error: 'Error en el mantenimiento' }, { status: 500 });
  }
}

// Los cron de Vercel llaman con GET.
export const GET = POST;
