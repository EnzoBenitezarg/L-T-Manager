import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirAdmin } from '@/lib/apiSegura';

// PATCH /api/clases/[id] — editar nombre, hora, cupo o activar/desactivar
export async function PATCH(request, { params }) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const { negocio } = ctx;

  try {
    const { id } = await params;
    const clase = await prisma.clase.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
    });
    if (!clase) return NextResponse.json({ error: 'Clase no encontrada' }, { status: 404 });

    const body = await request.json();
    const data = {};
    if (typeof body.nombre === 'string' && body.nombre.trim()) data.nombre = body.nombre.trim();
    if (Number.isInteger(Number(body.diaSemana)) && Number(body.diaSemana) >= 0 && Number(body.diaSemana) <= 6) {
      data.diaSemana = Number(body.diaSemana);
    }
    if (typeof body.hora === 'string' && /^\d{2}:\d{2}$/.test(body.hora)) data.hora = body.hora;
    if (Number.isInteger(Number(body.cupo)) && Number(body.cupo) >= 1) data.cupo = Number(body.cupo);
    if (Number(body.duracion) > 0) data.duracion = Number(body.duracion);
    if (typeof body.activo === 'boolean') data.activo = body.activo;

    const actualizada = await prisma.clase.update({ where: { id: clase.id }, data });
    return NextResponse.json(actualizada);
  } catch (error) {
    console.error('clases PATCH', error);
    return NextResponse.json({ error: 'Error al actualizar la clase' }, { status: 500 });
  }
}

// DELETE /api/clases/[id] — borra la clase y sus inscripciones
export async function DELETE(request, { params }) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const { negocio } = ctx;

  try {
    const { id } = await params;
    const clase = await prisma.clase.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
    });
    if (!clase) return NextResponse.json({ error: 'Clase no encontrada' }, { status: 404 });

    await prisma.clase.delete({ where: { id: clase.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('clases DELETE', error);
    return NextResponse.json({ error: 'Error al borrar la clase' }, { status: 500 });
  }
}
