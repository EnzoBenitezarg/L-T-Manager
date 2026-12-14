import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirAdmin } from '@/lib/apiSegura';

export async function PUT(request, { params }) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const { id } = await params;
    const body = await request.json();
    const { nombre, telefono, email, notas } = body;
    const result = await prisma.proveedor.updateMany({
      where: { id: Number(id), negocioId: negocio.id },
      data: {
        nombre: nombre?.trim(),
        telefono: telefono || null,
        email: email || null,
        notas: notas || null,
      },
    });
    if (result.count === 0) {
      return NextResponse.json({ error: 'Proveedor no encontrado' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[proveedores/[id]]', error);
    return NextResponse.json({ error: 'Error al actualizar proveedor' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const { id } = await params;
    await prisma.proveedor.deleteMany({ where: { id: Number(id), negocioId: negocio.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[proveedores/[id]]', error);
    return NextResponse.json({ error: 'Error al eliminar proveedor' }, { status: 500 });
  }
}
