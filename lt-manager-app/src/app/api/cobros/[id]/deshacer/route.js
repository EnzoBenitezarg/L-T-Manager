import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';
import { deshacerCobro, NoSePuede } from '@/lib/anulaciones';

// POST /api/cobros/[id]/deshacer — vuelve atrás un cobro recién hecho
export async function POST(request, { params }) {
  const ctx = await exigirModulo('cobros');
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const pagoId = Number(id);
  if (!Number.isInteger(pagoId)) return NextResponse.json({ error: 'Cobro no encontrado' }, { status: 404 });
  try {
    await prisma.$transaction((tx) => deshacerCobro(tx, { pagoId, negocioId: ctx.negocio.id }), { timeout: 15000 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof NoSePuede) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error('[cobros/deshacer]', error);
    return NextResponse.json({ error: 'No se pudo deshacer el cobro' }, { status: 500 });
  }
}
