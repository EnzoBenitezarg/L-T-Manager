import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/clientes/segmentos — listar segmentos guardados del negocio
export async function GET() {
  const ctxGuard = await exigirModulo('clientes');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const segmentos = await prisma.segmentoCliente.findMany({
      where: { negocioId: negocio.id },
      orderBy: { creadoEn: 'desc' },
    });
    return NextResponse.json(segmentos);
  } catch (error) {
    console.error('[clientes/segmentos]', error);
    return NextResponse.json({ error: 'Error al obtener segmentos' }, { status: 500 });
  }
}

// POST /api/clientes/segmentos — guardar la vista filtrada actual como segmento
export async function POST(request) {
  const ctxGuard = await exigirModulo('clientes');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const body = await request.json().catch(() => ({}));
    const nombre = String(body.nombre || '').trim();
    const busqueda = String(body.busqueda || '').trim();
    if (!nombre) return NextResponse.json({ error: 'El segmento necesita un nombre' }, { status: 400 });
    if (nombre.length > 60) return NextResponse.json({ error: 'El nombre es muy largo' }, { status: 400 });
    if (busqueda.length > 200) return NextResponse.json({ error: 'La búsqueda es muy larga' }, { status: 400 });

    const segmento = await prisma.segmentoCliente.create({
      data: { negocioId: negocio.id, nombre, busqueda },
    });
    return NextResponse.json(segmento, { status: 201 });
  } catch (error) {
    console.error('[clientes/segmentos]', error);
    return NextResponse.json({ error: 'Error al guardar el segmento' }, { status: 500 });
  }
}