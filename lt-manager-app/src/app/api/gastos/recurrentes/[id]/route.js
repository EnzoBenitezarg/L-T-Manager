import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirAdmin } from '@/lib/apiSegura';
import { parseConfig, serializarConfig } from '@/lib/negocioConfig';

export async function DELETE(request, { params }) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const { id } = await params;
    const cfg = parseConfig(negocio.config);
    const items = (cfg.gastosRecurrentes || []).filter((item) => Number(item.id) !== Number(id));
    await prisma.negocio.update({
      where: { id: negocio.id },
      data: { config: serializarConfig({ ...cfg, gastosRecurrentes: items }) },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[gastos/recurrentes/[id]]', error);
    return NextResponse.json({ error: 'Error al eliminar el recurrente' }, { status: 500 });
  }
}