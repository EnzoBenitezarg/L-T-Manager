import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirAdmin } from '@/lib/apiSegura';

const ESTADOS = new Set(['ACTIVA', 'VENCIDA', 'CANCELADA']);

// PATCH /api/membresias/[id] — cambiar el estado (cancelar, reactivar)
export async function PATCH(request, { params }) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const { negocio } = ctx;

  try {
    const { id } = await params;
    const body = await request.json();
    if (!ESTADOS.has(body.estado)) {
      return NextResponse.json({ error: 'Estado inválido' }, { status: 400 });
    }

    const membresia = await prisma.membresia.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
    });
    if (!membresia) return NextResponse.json({ error: 'Membresía no encontrada' }, { status: 404 });

    const actualizada = await prisma.membresia.update({
      where: { id: membresia.id },
      data: { estado: body.estado },
    });
    return NextResponse.json(actualizada);
  } catch (error) {
    console.error('membresias PATCH', error);
    return NextResponse.json({ error: 'Error al actualizar la membresía' }, { status: 500 });
  }
}

// DELETE /api/membresias/[id] — solo si no tiene pago asociado
export async function DELETE(request, { params }) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const { negocio } = ctx;

  try {
    const { id } = await params;
    const membresia = await prisma.membresia.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
    });
    if (!membresia) return NextResponse.json({ error: 'Membresía no encontrada' }, { status: 404 });
    if (membresia.pagoId) {
      return NextResponse.json(
        { error: 'No se puede borrar una membresía cobrada. Cancelala en su lugar.' },
        { status: 409 }
      );
    }
    await prisma.membresia.delete({ where: { id: membresia.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('membresias DELETE', error);
    return NextResponse.json({ error: 'Error al borrar la membresía' }, { status: 500 });
  }
}
