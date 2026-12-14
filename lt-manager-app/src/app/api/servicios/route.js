import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET() {
  const ctxGuard = await exigirModulo('servicios');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const servicios = await prisma.servicio.findMany({ where: { negocioId: negocio.id }, orderBy: { nombre: 'asc' } });
    return NextResponse.json(servicios);
  } catch (error) {
    console.error('[servicios]', error);
    return NextResponse.json({ error: 'Error al obtener servicios' }, { status: 500 });
  }
}

export async function POST(request) {
  const ctxGuard = await exigirModulo('servicios');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const body = await request.json();
    const { nombre, descripcion, precio, duracion, iva, capacidad } = body;

    if (!nombre?.trim()) return NextResponse.json({ error: 'Nombre requerido' }, { status: 400 });
    if (!precio || isNaN(Number(precio))) return NextResponse.json({ error: 'Precio inválido' }, { status: 400 });

    const servicio = await prisma.servicio.create({
      data: {
        nombre: nombre.trim(),
        descripcion: descripcion?.trim() || null,
        precio: Number(precio),
        duracion: Number(duracion) || 30,
        iva: Math.max(0, Number(iva) || 0),
        capacidad: Math.max(1, Math.floor(Number(capacidad) || 1)),
        negocioId: negocio.id,
      },
    });
    return NextResponse.json(servicio, { status: 201 });
  } catch (error) {
    console.error('[servicios]', error);
    return NextResponse.json({ error: 'Error al crear servicio' }, { status: 500 });
  }
}
