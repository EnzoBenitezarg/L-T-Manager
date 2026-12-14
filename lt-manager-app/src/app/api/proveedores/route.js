import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirAdmin } from '@/lib/apiSegura';

export async function GET() {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const proveedores = await prisma.proveedor.findMany({
      where: { negocioId: negocio.id },
      orderBy: { nombre: 'asc' },
      include: { _count: { select: { compras: true } } },
    });
    return NextResponse.json(proveedores);
  } catch (error) {
    console.error('[proveedores]', error);
    return NextResponse.json({ error: 'Error al obtener proveedores' }, { status: 500 });
  }
}

export async function POST(request) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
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
  } catch (error) {
    console.error('[proveedores]', error);
    return NextResponse.json({ error: 'Error al crear proveedor' }, { status: 500 });
  }
}
