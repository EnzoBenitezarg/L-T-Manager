import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { saldoPase, paseVigente, venceEl } from '@/lib/pases';

// PATCH /api/pases/[id] — { accion: 'cancelar' } da de baja un pase
export async function PATCH(request, { params }) {
  const ctxGuard = await exigirModulo('cobros');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const { id } = await params;
    const body = await request.json();
    const pase = await prisma.pase.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
    });
    if (!pase) return NextResponse.json({ error: 'Pase no encontrado' }, { status: 404 });

    if (body.accion === 'cancelar') {
      const actualizado = await prisma.pase.update({
        where: { id: pase.id },
        data: { activo: false },
      });
      return NextResponse.json({
        ...actualizado,
        saldo: saldoPase(actualizado),
        vigente: paseVigente(actualizado),
        vencimiento: venceEl(actualizado),
      });
    }

    return NextResponse.json({ error: 'Acción no válida' }, { status: 400 });
  } catch (error) {
    console.error('api/pases/[id] error', error);
    return NextResponse.json({ error: 'Error al actualizar el pase' }, { status: 500 });
  }
}