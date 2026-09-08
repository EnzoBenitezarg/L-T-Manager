import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo } from '@/lib/auth';

export async function PATCH(request, { params }) {
  const negocio = await getNegocioActivo();
  if (!negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  try {
    const { id } = await params;
    const body = await request.json();
    const { accion, monto } = body;
    const montoNum = Number(monto);
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      return NextResponse.json({ error: 'El monto debe ser un número mayor a 0' }, { status: 400 });
    }
    if (!['CANJEAR', 'RECARGAR'].includes(accion)) {
      return NextResponse.json({ error: 'Acción inválida' }, { status: 400 });
    }

    if (accion === 'CANJEAR') {
      const gc = await prisma.giftCard.findFirst({ where: { id: Number(id), negocioId: negocio.id } });
      if (!gc) return NextResponse.json({ error: 'Gift card no encontrada' }, { status: 404 });
      const nuevoSaldo = Math.max(0, gc.saldo - montoNum);
      await prisma.giftCard.updateMany({
        where: { id: Number(id), negocioId: negocio.id },
        data: { saldo: nuevoSaldo },
      });
    } else {
      const result = await prisma.giftCard.updateMany({
        where: { id: Number(id), negocioId: negocio.id },
        data: { saldo: { increment: montoNum } },
      });
      if (result.count === 0) return NextResponse.json({ error: 'Gift card no encontrada' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: 'Error al actualizar gift card' }, { status: 500 });
  }
}
