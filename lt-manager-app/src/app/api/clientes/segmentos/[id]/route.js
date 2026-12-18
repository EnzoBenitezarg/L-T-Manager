import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// DELETE /api/clientes/segmentos/[id] — borrar un segmento del negocio
export async function DELETE(_request, { params }) {
  const ctxGuard = await exigirModulo('clientes');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const id = Number((await params).id);
    if (!Number.isInteger(id)) return NextResponse.json({ error: 'Segmento inválido' }, { status: 400 });

    const existe = await prisma.segmentoCliente.findFirst({
      where: { id, negocioId: negocio.id },
      select: { id: true },
    });
    if (!existe) return NextResponse.json({ error: 'Segmento no encontrado' }, { status: 404 });

    await prisma.segmentoCliente.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[clientes/segmentos/[id]]', error);
    return NextResponse.json({ error: 'Error al borrar el segmento' }, { status: 500 });
  }
}