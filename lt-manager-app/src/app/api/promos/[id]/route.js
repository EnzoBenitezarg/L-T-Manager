import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo } from '@/lib/auth';

const TIPOS_VALIDOS = ['DESCUENTO_PCT', 'DESCUENTO_FIJO'];

export async function PATCH(request, { params }) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const { id } = await params;
    const body = await request.json();

    const data = {};
    if (body.nombre != null) {
      if (String(body.nombre).trim() === '') {
        return NextResponse.json({ error: 'El nombre no puede estar vacío' }, { status: 400 });
      }
      data.nombre = String(body.nombre).trim();
    }
    if (body.tipo != null) {
      if (TIPOS_VALIDOS.includes(body.tipo)) {
        data.tipo = body.tipo;
      }
    }
    if (body.valor != null) {
      const valorNum = Number(body.valor);
      if (!Number.isFinite(valorNum) || valorNum <= 0) {
        return NextResponse.json({ error: 'El valor debe ser un número mayor a 0' }, { status: 400 });
      }
      data.valor = valorNum;
    }
    if (body.activa != null) {
      data.activa = Boolean(body.activa);
    }
    if (Object.prototype.hasOwnProperty.call(body, 'hasta')) {
      if (body.hasta == null || body.hasta === '' || body.hasta === 'null') {
        data.hasta = null;
      } else {
        const parsed = new Date(body.hasta);
        if (Number.isNaN(parsed.getTime())) {
          return NextResponse.json({ error: 'Fecha inválida' }, { status: 400 });
        }
        data.hasta = parsed;
      }
    }

    const result = await prisma.promo.updateMany({
      where: { id: Number(id), negocioId: negocio.id },
      data,
    });
    if (result.count === 0) return NextResponse.json({ error: 'Promo no encontrada' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: 'Error al actualizar promo' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const { id } = await params;
    await prisma.promo.deleteMany({ where: { id: Number(id), negocioId: negocio.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: 'Error al eliminar promo' }, { status: 500 });
  }
}
