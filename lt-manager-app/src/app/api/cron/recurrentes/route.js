import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { aplicarRecurrentes } from '@/lib/aplicarRecurrentes';
import { cronAutorizado } from '@/lib/cron';

export const dynamic = 'force-dynamic';

// POST /api/cron/recurrentes — aplica los gastos recurrentes del mes para TODOS
// los negocios, sin repetir los que ya se cargaron. Programado en vercel.json a las 6 UTC.
export async function POST(request) {
  const rechazo = cronAutorizado(request);
  if (rechazo) return rechazo;

  try {
    const negocios = await prisma.negocio.findMany({
      select: { id: true, config: true },
    });

    const porNegocio = [];
    for (const negocio of negocios) {
      try {
        const creados = await aplicarRecurrentes(negocio);
        porNegocio.push({ negocioId: negocio.id, ok: true, creados });
      } catch (error) {
        console.error(`Error al aplicar recurrentes del negocio ${negocio.id}:`, error);
        porNegocio.push({ negocioId: negocio.id, ok: false, error: error.message });
      }
    }

    const totales = { negocios: negocios.length, aplicados: 0, creados: 0, conError: 0 };
    for (const r of porNegocio) {
      if (!r.ok) {
        totales.conError += 1;
        continue;
      }
      if (r.creados > 0) totales.aplicados += 1;
      totales.creados += r.creados;
    }

    return NextResponse.json({ ok: true, porNegocio, totales });
  } catch (error) {
    console.error('Error en cron /api/cron/recurrentes:', error);
    return NextResponse.json({ error: 'Error al aplicar los gastos recurrentes' }, { status: 500 });
  }
}

// Los cron de Vercel llaman con GET.
export const GET = POST;
