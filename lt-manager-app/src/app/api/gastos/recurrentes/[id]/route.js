import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo } from '@/lib/auth';
import { parseConfig, serializarConfig } from '@/lib/negocioConfig';

export async function DELETE(request, { params }) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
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
    return NextResponse.json({ error: 'Error al eliminar el recurrente' }, { status: 500 });
  }
}