import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { idDelNegocio } from '@/lib/pertenencia';
import { exigirNegocio, exigirAdmin } from '@/lib/apiSegura';

// GET /api/sellos — tarjetas de sellos del negocio
export async function GET() {
  const ctx = await exigirNegocio();
  if (ctx instanceof Response) return ctx;
  try {
    const tarjetas = await prisma.tarjetaSello.findMany({
      where: { negocioId: ctx.negocio.id },
      orderBy: { creadoEn: 'desc' },
      include: {
        servicio: { select: { id: true, nombre: true } },
        _count: { select: { progresos: true } },
      },
    });
    return NextResponse.json(tarjetas);
  } catch (error) {
    console.error('[sellos]', error);
    return NextResponse.json({ error: 'Error al obtener las tarjetas' }, { status: 500 });
  }
}

// POST /api/sellos — crear tarjeta
export async function POST(request) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  try {
    const body = await request.json();
    const { nombre, servicioId, cantidadSellos, recompensa } = body;
    if (!nombre?.trim() || !recompensa?.trim()) {
      return NextResponse.json({ error: 'Nombre y recompensa son obligatorios' }, { status: 400 });
    }
    const cantidad = Math.max(1, Math.floor(Number(cantidadSellos) || 0));
    if (cantidad < 2) {
      return NextResponse.json({ error: 'La tarjeta necesita al menos 2 sellos' }, { status: 400 });
    }

    const idServicio = await idDelNegocio(prisma.servicio, servicioId, ctx.negocio.id);
    if (idServicio === false) return NextResponse.json({ error: 'Ese servicio no es de este negocio' }, { status: 400 });

    const tarjeta = await prisma.tarjetaSello.create({
      data: {
        negocioId: ctx.negocio.id,
        nombre: nombre.trim(),
        recompensa: recompensa.trim(),
        cantidadSellos: cantidad,
        servicioId: idServicio,
      },
      include: { servicio: { select: { id: true, nombre: true } } },
    });
    return NextResponse.json(tarjeta, { status: 201 });
  } catch (error) {
    console.error('[sellos]', error);
    return NextResponse.json({ error: 'Error al crear la tarjeta' }, { status: 500 });
  }
}

// PATCH /api/sellos — actualizar tarjeta (nombre, recompensa, servicio, activa)
export async function PATCH(request) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  try {
    const body = await request.json();
    const { id, nombre, servicioId, cantidadSellos, recompensa, activa } = body;
    if (!id) return NextResponse.json({ error: 'Falta la tarjeta' }, { status: 400 });

    const data = {};
    if (nombre !== undefined && nombre.trim()) data.nombre = nombre.trim();
    if (recompensa !== undefined && recompensa.trim()) data.recompensa = recompensa.trim();
    if (servicioId !== undefined) {
      const idServicio = await idDelNegocio(prisma.servicio, servicioId, ctx.negocio.id);
      if (idServicio === false) return NextResponse.json({ error: 'Ese servicio no es de este negocio' }, { status: 400 });
      data.servicioId = idServicio;
    }
    if (cantidadSellos !== undefined) data.cantidadSellos = Math.max(2, Math.floor(Number(cantidadSellos) || 0));
    if (activa !== undefined) data.activa = Boolean(activa);

    const res = await prisma.tarjetaSello.updateMany({
      where: { id: Number(id), negocioId: ctx.negocio.id },
      data,
    });
    if (res.count === 0) return NextResponse.json({ error: 'Tarjeta no encontrada' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[sellos]', error);
    return NextResponse.json({ error: 'Error al actualizar la tarjeta' }, { status: 500 });
  }
}

// DELETE /api/sellos?id=1 — eliminar tarjeta
export async function DELETE(request) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  try {
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id'));
    if (!id) return NextResponse.json({ error: 'Falta la tarjeta' }, { status: 400 });

    await prisma.tarjetaSello.deleteMany({ where: { id, negocioId: ctx.negocio.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[sellos]', error);
    return NextResponse.json({ error: 'Error al eliminar la tarjeta' }, { status: 500 });
  }
}
