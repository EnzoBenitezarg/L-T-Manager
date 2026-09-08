import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo } from '@/lib/auth';

const TIPOS_VALIDOS = ['DESCUENTO_PCT', 'DESCUENTO_FIJO'];

export async function GET() {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const promos = await prisma.promo.findMany({
      where: { negocioId: negocio.id },
      orderBy: { creadoEn: 'desc' },
    });
    return NextResponse.json(promos);
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener promos' }, { status: 500 });
  }
}

export async function POST(request) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const body = await request.json();
    const { nombre, tipo, valor, activa, hasta } = body;

    if (!nombre?.trim()) {
      return NextResponse.json({ error: 'El nombre es requerido' }, { status: 400 });
    }

    const tipoFinal = TIPOS_VALIDOS.includes(tipo) ? tipo : 'DESCUENTO_PCT';

    const valorNum = Number(valor);
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
      return NextResponse.json({ error: 'El valor debe ser un número mayor a 0' }, { status: 400 });
    }

    let hastaDate = null;
    if (hasta != null && hasta !== '' && hasta !== 'null') {
      const parsed = new Date(hasta);
      if (!Number.isNaN(parsed.getTime())) hastaDate = parsed;
    }

    const promo = await prisma.promo.create({
      data: {
        nombre: nombre.trim(),
        tipo: tipoFinal,
        valor: valorNum,
        activa: activa !== false,
        hasta: hastaDate,
        negocioId: negocio.id,
      },
    });
    return NextResponse.json(promo, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Error al crear promo' }, { status: 500 });
  }
}
