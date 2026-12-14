import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function PUT(request, { params }) {
  const ctxGuard = await exigirModulo('servicios');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const { id } = await params;
    const body = await request.json();
    const { nombre, descripcion, precio, duracion, iva, capacidad } = body;

    if (nombre == null || String(nombre).trim() === '') {
      return NextResponse.json({ error: 'El nombre es requerido' }, { status: 400 });
    }
    const precioNum = Number(precio);
    if (!Number.isFinite(precioNum) || precioNum < 0) {
      return NextResponse.json({ error: 'El precio es inválido' }, { status: 400 });
    }
    const ivaNum = Number(iva);
    const durNum = Number(duracion);
    const servicio = await prisma.servicio.updateMany({
      where: { id: Number(id), negocioId: negocio.id },
      data: {
        nombre: String(nombre).trim(),
        descripcion: descripcion != null ? String(descripcion).trim() || null : undefined,
        precio: precioNum,
        duracion: Number.isFinite(durNum) && durNum > 0 ? Math.floor(durNum) : 30,
        iva: Number.isFinite(ivaNum) ? Math.max(0, ivaNum) : undefined,
        capacidad: capacidad != null ? Math.max(1, Math.floor(Number(capacidad) || 1)) : undefined,
      },
    });
    if (servicio.count === 0) return NextResponse.json({ error: 'Servicio no encontrado' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[servicios/[id]]', error);
    return NextResponse.json({ error: 'Error al actualizar servicio' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const ctxGuard = await exigirModulo('servicios');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const { id } = await params;
    await prisma.servicio.deleteMany({ where: { id: Number(id), negocioId: negocio.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    // FK turno.servicio = RESTRICT a propósito: el catálogo no se borra si el
    // servicio ya tiene turnos (ese historial pertenece a los turnos).
    if (error?.code === 'P2003' || error?.code === 'P2014') {
      return NextResponse.json(
        { error: 'Ese servicio ya tiene turnos asociados: no se puede eliminar. Podés desactivarlo en su edición.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: 'Error al eliminar servicio' }, { status: 500 });
  }
}
