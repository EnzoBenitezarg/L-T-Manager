import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo } from '@/lib/auth';

export async function GET() {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const proveedores = await prisma.proveedor.findMany({
      where: { negocioId: negocio.id },
      orderBy: { nombre: 'asc' },
      include: { _count: { select: { compras: true } } },
    });
    return NextResponse.json(proveedores);
  } catch {
    return NextResponse.json({ error: 'Error al obtener proveedores' }, { status: 500 });
  }
}

export async function POST(request) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const body = await request.json();
    const { nombre, telefono, email, notas } = body;
    if (!nombre?.trim()) {
      return NextResponse.json({ error: 'El nombre es requerido' }, { status: 400 });
    }
    const proveedor = await prisma.proveedor.create({
      data: {
        nombre: nombre.trim(),
        telefono: telefono || null,
        email: email || null,
        notas: notas || null,
        negocioId: negocio.id,
      },
    });
    return NextResponse.json(proveedor, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Error al crear proveedor' }, { status: 500 });
  }
}
