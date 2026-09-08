import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo } from '@/lib/auth';

// GET /api/deudas — listar deudas del negocio activo
export async function GET() {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const deudas = await prisma.deuda.findMany({
      where: { negocioId: negocio.id },
      orderBy: { creadoEn: 'desc' },
      include: {
        cliente: true,
        turno: { include: { servicio: true } },
        abonos: { orderBy: { fecha: 'desc' } },
      },
    });
    const totalPendiente = Math.round(
      deudas
        .filter((d) => d.estado === 'ABIERTA')
        .reduce((s, d) => s + Number(d.saldo || 0), 0) * 100
    ) / 100;
    return NextResponse.json({ deudas, totalPendiente });
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener deudas' }, { status: 500 });
  }
}

// POST /api/deudas — crear deuda suelta
export async function POST(request) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const body = await request.json();
    const { clienteId, concepto, total } = body;

    const clienteIdNum = Number(clienteId);
    const totalNum = Number(total);
    if (!Number.isInteger(clienteIdNum) || clienteIdNum <= 0) {
      return NextResponse.json({ error: 'Cliente inválido' }, { status: 400 });
    }
    if (!concepto?.trim()) {
      return NextResponse.json({ error: 'El concepto es requerido' }, { status: 400 });
    }
    if (!Number.isFinite(totalNum) || totalNum <= 0) {
      return NextResponse.json({ error: 'El total debe ser mayor a 0' }, { status: 400 });
    }

    const cliente = await prisma.cliente.findFirst({
      where: { id: clienteIdNum, negocioId: negocio.id },
    });
    if (!cliente) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });

    const deuda = await prisma.deuda.create({
      data: {
        clienteId: clienteIdNum,
        concepto: concepto.trim(),
        total: totalNum,
        saldo: totalNum,
        estado: 'ABIERTA',
        negocioId: negocio.id,
      },
      include: { cliente: true },
    });
    return NextResponse.json(deuda, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Error al crear deuda' }, { status: 500 });
  }
}