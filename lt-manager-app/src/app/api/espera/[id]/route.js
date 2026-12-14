import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// DELETE /api/espera/[id] — quitar de lista de espera
export async function DELETE(request, { params }) {
  const ctxGuard = await exigirModulo('turnos');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const { id } = await params;
    await prisma.listaEspera.deleteMany({ where: { id: Number(id), negocioId: negocio.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[espera/[id]]', error);
    return NextResponse.json({ error: 'Error al quitar de espera' }, { status: 500 });
  }
}
