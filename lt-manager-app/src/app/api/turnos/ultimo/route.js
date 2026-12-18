import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';

// GET /api/turnos/ultimo?clienteId=1 — qué se hizo la última vez y con quién.
export async function GET(request) {
  const ctx = await exigirModulo('turnos');
  if (ctx instanceof Response) return ctx;
  try {
    const clienteId = Number(new URL(request.url).searchParams.get('clienteId')) || 0;
    const turno = await prisma.turno.findFirst({
      where: { negocioId: ctx.negocio.id, clienteId, fecha: { lt: new Date() }, estado: { notIn: ['CANCELADO', 'NO_SHOW'] } },
      orderBy: { fecha: 'desc' },
      select: { fecha: true, servicioId: true, profesionalId: true },
    });
    return NextResponse.json(turno);
  } catch (error) {
    console.error('[turnos/ultimo]', error);
    return NextResponse.json({ error: 'No se pudo ver el último turno' }, { status: 500 });
  }
}
