import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { idDelNegocio } from '@/lib/pertenencia';

export async function GET() {
  const ctxGuard = await exigirModulo('presupuestos');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const presupuestos = await prisma.presupuesto.findMany({
      where: { negocioId: negocio.id },
      orderBy: { creadoEn: 'desc' },
      include: { cliente: true, items: true },
    });
    return NextResponse.json(presupuestos.map((p) => ({
      ...p,
      total: p.items.reduce((acc, it) => acc + it.cantidad * it.precioUnitario, 0),
    })));
  } catch (error) {
    console.error('[presupuestos]', error);
    return NextResponse.json({ error: 'Error al obtener presupuestos' }, { status: 500 });
  }
}

export async function POST(request) {
  const ctxGuard = await exigirModulo('presupuestos');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const body = await request.json();
    const { clienteId, vigenciaDias, notas, items } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Debe haber al menos un ítem' }, { status: 400 });
    }
    const itemsValidos = items.map((it) => ({
      descripcion: String(it.descripcion || '').trim(),
      cantidad: Number(it.cantidad),
      precioUnitario: Number(it.precioUnitario),
    }));
    for (const it of itemsValidos) {
      if (!it.descripcion) {
        return NextResponse.json({ error: 'La descripción de cada ítem es requerida' }, { status: 400 });
      }
      if (!Number.isFinite(it.cantidad) || it.cantidad < 1) {
        return NextResponse.json({ error: 'La cantidad debe ser al menos 1' }, { status: 400 });
      }
      if (!Number.isFinite(it.precioUnitario) || it.precioUnitario < 0) {
        return NextResponse.json({ error: 'El precio unitario no puede ser negativo' }, { status: 400 });
      }
    }

    const idCliente = await idDelNegocio(prisma.cliente, clienteId, negocio.id);
    if (idCliente === false) return NextResponse.json({ error: 'Ese cliente no es de este negocio' }, { status: 400 });

    const ultimo = await prisma.presupuesto.findFirst({
      where: { negocioId: negocio.id },
      orderBy: { numero: 'desc' },
      select: { numero: true },
    });
    const numero = (ultimo?.numero ?? 0) + 1;

    const presupuesto = await prisma.presupuesto.create({
      data: {
        numero,
        vigenciaDias: Number(vigenciaDias) > 0 ? Number(vigenciaDias) : 7,
        notas: notas ? String(notas).trim() : null,
        negocioId: negocio.id,
        clienteId: idCliente,
        items: {
          create: itemsValidos,
        },
      },
      include: { cliente: true, items: true },
    });

    return NextResponse.json({ ...presupuesto, total: presupuesto.items.reduce((acc, it) => acc + it.cantidad * it.precioUnitario, 0) }, { status: 201 });
  } catch (error) {
    console.error('[presupuestos]', error);
    return NextResponse.json({ error: 'Error al crear presupuesto' }, { status: 500 });
  }
}
