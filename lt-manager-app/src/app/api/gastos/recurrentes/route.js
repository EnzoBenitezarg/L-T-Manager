import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirAdmin } from '@/lib/apiSegura';
import { parseConfig, serializarConfig } from '@/lib/negocioConfig';
import { claveMes, fechaArgentina, proximaAplicacion } from '@/lib/gastosRecurrentes';

export async function GET() {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const cfg = parseConfig(negocio.config);
    const fecha = fechaArgentina();
    const mesActual = claveMes(fecha);
    return NextResponse.json({
      items: cfg.gastosRecurrentes || [],
      diaHoy: fecha.dia,
      mesActual,
      proximaAplicacion: proximaAplicacion(cfg.gastosRecurrentes, fecha),
    });
  } catch (error) {
    console.error('[gastos/recurrentes]', error);
    return NextResponse.json({ error: 'Error al obtener recurrentes' }, { status: 500 });
  }
}

export async function POST(request) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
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
    console.error('[gastos/recurrentes]', error);
    return NextResponse.json({ error: 'Error al guardar el recurrente' }, { status: 500 });
  }
}