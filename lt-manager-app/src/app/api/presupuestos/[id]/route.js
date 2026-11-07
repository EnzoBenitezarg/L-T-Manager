import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

const ESTADOS = ['NUEVO', 'ENVIADO', 'APROBADO', 'VENCIDO', 'COBRADO'];

export async function PATCH(request, { params }) {
  const ctxGuard = await exigirModulo('presupuestos');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const { id } = await params;
    const body = await request.json();
    const { estado } = body;
    if (!ESTADOS.includes(estado)) {
      return NextResponse.json({ error: 'Estado inválido' }, { status: 400 });
    }
    const result = await prisma.presupuesto.updateMany({
      where: { id: Number(id), negocioId: negocio.id },
      data: { estado },
    });
    if (result.count === 0) return NextResponse.json({ error: 'Presupuesto no encontrado' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: 'Error al actualizar presupuesto' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const ctxGuard = await exigirModulo('presupuestos');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const { id } = await params;
    await prisma.presupuesto.deleteMany({ where: { id: Number(id), negocioId: negocio.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: 'Error al eliminar presupuesto' }, { status: 500 });
  }
}
