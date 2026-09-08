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

function proximaAplicacion(items, fecha, mesActual) {
  const dias = items.map((i) => Number(i.diaMes)).filter((d) => Number.isInteger(d) && d >= 1 && d <= 28);
  if (dias.length === 0) return null;
  const pendientes = dias.filter((d) => d >= fecha.dia).sort((a, b) => a - b);
  if (pendientes.length > 0) return `${mesActual}-${String(pendientes[0]).padStart(2, '0')}`;
  const [anio, mes] = mesActual.split('-').map(Number);
  const proximo = mes === 12 ? `${anio + 1}-01` : `${anio}-${String(mes + 1).padStart(2, '0')}`;
  const primero = dias.sort((a, b) => a - b)[0];
  return `${proximo}-${String(primero).padStart(2, '0')}`;
}

export async function GET() {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const cfg = parseConfig(negocio.config);
    const fecha = fechaEnZona(zonaDe(cfg));
    const mesActual = `${fecha.anio}-${String(fecha.mes).padStart(2, '0')}`;
    return NextResponse.json({
      items: cfg.gastosRecurrentes || [],
      diaHoy: fecha.dia,
      mesActual,
      proximaAplicacion: proximaAplicacion(cfg.gastosRecurrentes || [], fecha, mesActual),
    });
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener recurrentes' }, { status: 500 });
  }
}

export async function POST(request) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const body = await request.json();
    const { concepto, monto, categoria, diaMes } = body;
    if (!concepto?.trim() || monto == null || diaMes == null) {
      return NextResponse.json({ error: 'Faltan datos requeridos' }, { status: 400 });
    }
    const dia = Number(diaMes);
    if (!Number.isInteger(dia) || dia < 1 || dia > 28) {
      return NextResponse.json({ error: 'El día debe ser entre 1 y 28' }, { status: 400 });
    }
    const cfg = parseConfig(negocio.config);
    const nuevoItem = {
      id: Date.now(),
      concepto: concepto.trim(),
      monto: Number(monto),
      categoria: categoria?.trim() || null,
      diaMes: dia,
    };
    await prisma.negocio.update({
      where: { id: negocio.id },
      data: { config: serializarConfig({ ...cfg, gastosRecurrentes: [...(cfg.gastosRecurrentes || []), nuevoItem] }) },
    });
    return NextResponse.json(nuevoItem, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Error al guardar el recurrente' }, { status: 500 });
  }
}