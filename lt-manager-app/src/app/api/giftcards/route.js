import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo } from '@/lib/auth';

const CARACTERES = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';

function generarCodigo() {
  let codigo = 'LT-';
  for (let i = 0; i < 6; i++) {
    codigo += CARACTERES[Math.floor(Math.random() * CARACTERES.length)];
  }
  return codigo;
}

export async function GET() {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const giftCards = await prisma.giftCard.findMany({
      where: { negocioId: negocio.id },
      orderBy: { creadoEn: 'desc' },
      include: { cliente: true },
    });
    return NextResponse.json(giftCards);
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener gift cards' }, { status: 500 });
  }
}

export async function POST(request) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const body = await request.json();
    const { monto, clienteId } = body;
    const montoNum = Number(monto);
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      return NextResponse.json({ error: 'El monto debe ser un número mayor a 0' }, { status: 400 });
    }

    let codigo;
    for (let intento = 0; intento < 5; intento++) {
      codigo = generarCodigo();
      const existente = await prisma.giftCard.findUnique({ where: { codigo } });
      if (!existente) break;
      if (intento === 4) {
        return NextResponse.json({ error: 'No se pudo generar un código único' }, { status: 500 });
      }
    }

    const giftCard = await prisma.giftCard.create({
      data: {
        codigo,
        monto: montoNum,
        saldo: montoNum,
        negocioId: negocio.id,
        clienteId: clienteId ? Number(clienteId) : null,
      },
      include: { cliente: true },
    });
    return NextResponse.json(giftCard, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Error al crear gift card' }, { status: 500 });
  }
}
