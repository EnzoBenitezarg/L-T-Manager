import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { parseConfig, serializarConfig, zonaDe } from '@/lib/negocioConfig';
import { cronAutorizado } from '@/lib/cron';

export const dynamic = 'force-dynamic';

function fechaEnZona(zona) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const [anio, mes, dia] = partes.split('-').map(Number);
  return { anio, mes, dia };
}

// Aplica los gastos recurrentes mensuales de UN negocio. Espejo de la lógica de
// src/app/api/gastos/route.js (aplicarRecurrentes) pero sin sesión y disponible
// para el cron. Idempotente vía el marcador `recurrentesAplicado` (YYYY-MM).
async function aplicarRecurrentesNegocio(negocio) {
  const cfg = parseConfig(negocio.config);
  const items = cfg.gastosRecurrentes || [];
  if (items.length === 0) return { aplicado: false, creados: 0 };

  const fecha = fechaEnZona(zonaDe(cfg));
  const mesActual = `${fecha.anio}-${String(fecha.mes).padStart(2, '0')}`;
  if (cfg.recurrentesAplicado === mesActual) return { aplicado: false, creados: 0 };

  const aCrear = items.filter((item) => Number(item.diaMes) <= fecha.dia);
  if (aCrear.length === 0) return { aplicado: false, creados: 0 };

  await prisma.$transaction([
    ...aCrear.map((item) =>
      prisma.gasto.create({
        data: {
          concepto: String(item.concepto),
          monto: Number(item.monto),
          categoria: item.categoria ? String(item.categoria) : null,
          negocioId: negocio.id,
        },
      })
    ),
    prisma.negocio.update({
      where: { id: negocio.id },
      data: { config: serializarConfig({ ...cfg, recurrentesAplicado: mesActual }) },
    }),
  ]);

  return { aplicado: true, creados: aCrear.length };
}

// POST /api/cron/recurrentes — aplica los gastos recurrentes del mes para TODOS
// los negocios, idempotente por mes. Programado en vercel.json a las 6 UTC.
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
        const detalle = await aplicarRecurrentesNegocio(negocio);
        porNegocio.push({ negocioId: negocio.id, ok: true, detalle });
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
      if (r.detalle.aplicado) totales.aplicados += 1;
      totales.creados += r.detalle.creados;
    }

    return NextResponse.json({ ok: true, porNegocio, totales });
  } catch (error) {
    console.error('Error en cron /api/cron/recurrentes:', error);
    return NextResponse.json({ error: 'Error al aplicar los gastos recurrentes' }, { status: 500 });
  }
}