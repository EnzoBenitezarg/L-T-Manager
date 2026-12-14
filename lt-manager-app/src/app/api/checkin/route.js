import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';

// GET /api/checkin?clienteId=  — check-ins del negocio (o de un cliente)
export async function GET(request) {
  const ctx = await exigirModulo('clientes');
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;

  try {
    const { searchParams } = new URL(request.url);
    const clienteId = Number(searchParams.get('clienteId')) || null;

    const checkIns = await prisma.checkIn.findMany({
      where: { negocioId: negocio.id, ...(clienteId ? { clienteId } : {}) },
      orderBy: { fecha: 'desc' },
      take: clienteId ? 20 : 50,
      include: { cliente: { select: { id: true, nombre: true } } },
    });
    return NextResponse.json(checkIns);
  } catch (error) {
    console.error('[checkin]', error);
    return NextResponse.json({ error: 'Error al obtener los check-ins' }, { status: 500 });
  }
}

// POST /api/checkin { clienteId } — registra un check-in manual
export async function POST(request) {
  const ctx = await exigirModulo('clientes');
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;

  try {
    const body = await request.json();
    const clienteId = Number(body.clienteId);
    if (!clienteId) {
      return NextResponse.json({ error: 'Cliente inválido' }, { status: 400 });
    }

    const cliente = await prisma.cliente.findFirst({
      where: { id: clienteId, negocioId: negocio.id },
      select: { id: true },
    });
    if (!cliente) {
      return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
    }

    const checkIn = await prisma.checkIn.create({
      data: { negocioId: negocio.id, clienteId, registradoPor: ctx.usuario?.id ?? null },
    });
    return NextResponse.json(checkIn, { status: 201 });
  } catch (error) {
    console.error('[checkin]', error);
    return NextResponse.json({ error: 'Error al registrar el check-in' }, { status: 500 });
  }
}
