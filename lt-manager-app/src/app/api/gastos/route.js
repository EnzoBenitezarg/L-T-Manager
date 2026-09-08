import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo } from '@/lib/auth';
import { parseConfig, serializarConfig, zonaDe } from '@/lib/negocioConfig';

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

async function aplicarRecurrentes(negocio) {
  const cfg = parseConfig(negocio.config);
  const items = cfg.gastosRecurrentes || [];
  if (items.length === 0) return;
  const fecha = fechaEnZona(zonaDe(cfg));
  const mesActual = `${fecha.anio}-${String(fecha.mes).padStart(2, '0')}`;
  if (cfg.recurrentesAplicado === mesActual) return;
  const aCrear = items.filter((item) => Number(item.diaMes) <= fecha.dia);
  if (aCrear.length === 0) return;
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
}

// GET /api/gastos
export async function GET() {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    await aplicarRecurrentes(negocio);
    const gastos = await prisma.gasto.findMany({ where: { negocioId: negocio.id }, orderBy: { fecha: 'desc' } });
    return NextResponse.json(gastos);
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener gastos' }, { status: 500 });
  }
}

// POST /api/gastos
export async function POST(request) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const body = await request.json();
    const { concepto, monto, categoria } = body;
    if (!concepto?.trim() || monto == null) {
      return NextResponse.json({ error: 'Faltan datos requeridos' }, { status: 400 });
    }
    const gasto = await prisma.gasto.create({
      data: { concepto: concepto.trim(), monto: Number(monto), categoria: categoria?.trim() || null, negocioId: negocio.id },
    });
    return NextResponse.json(gasto, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Error al crear gasto' }, { status: 500 });
  }
}
