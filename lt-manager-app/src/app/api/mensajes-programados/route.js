import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirNegocio, exigirAdmin } from '@/lib/apiSegura';
import { parseConfig } from '@/lib/negocioConfig';
import { ejecutarAutomatizaciones } from '@/lib/jobs';

export const dynamic = 'force-dynamic';

// GET /api/mensajes-programados
// Corre las automatizaciones del negocio (jobs lazy e idempotentes) y devuelve
// el buzón de mensajes listos para enviar + la configuración disponible.
export async function GET() {
  const base = await exigirNegocio();
  if (base instanceof Response) return base;

  const negocio = base.negocio;
  const resultados = await ejecutarAutomatizaciones(negocio);

  const [estado, config] = await Promise.all([
    prisma.negocio.findUnique({
      where: { id: negocio.id },
      include: {
        mensajesProgramados: {
          orderBy: [{ estado: 'asc' }, { agendadoPara: 'desc' }],
          include: { turno: { select: { fecha: true, estado: true } }, cliente: { select: { nombre: true } } },
        },
      },
    }),
    prisma.negocio.findUnique({ where: { id: negocio.id } }),
  ]);

  const todos = estado.mensajesProgramados || [];
  const pendientes = todos.filter((m) => m.estado === 'PENDIENTE');
  const historial = todos.filter((m) => m.estado !== 'PENDIENTE').slice(0, 50);

  return NextResponse.json({
    ok: true,
    resultados,
    buzon: { pendientes, historial },
    automatizaciones: parseConfig(config.config).automatizaciones,
    notificaciones: parseConfig(config.config).notificaciones,
  });
}

// POST /api/mensajes-programados
// "Generar ahora": fuerza la corrida de todos los jobs (ignora el guard diario).
export async function POST() {
  const base = await exigirAdmin();
  if (base instanceof Response) return base;

  const resultados = await ejecutarAutomatizaciones(base.negocio, { forzar: true });

  const pendientes = await prisma.mensajeProgramado.findMany({
    where: { negocioId: base.negocio.id, estado: 'PENDIENTE' },
    orderBy: { agendadoPara: 'desc' },
    include: { turno: { select: { fecha: true, estado: true } }, cliente: { select: { nombre: true } } },
  });

  return NextResponse.json({ ok: true, resultados, buzon: { pendientes } });
}