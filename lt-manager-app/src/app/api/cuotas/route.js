import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirNegocio, exigirAdmin } from '@/lib/apiSegura';
import { periodoDe, periodoAnterior, calcularVencimiento } from '@/lib/membresia';
import { cuotasDelMes } from '@/lib/cuotas';

// GET /api/cuotas?periodo=YYYY-MM — resumen y detalle de cuotas del período
export async function GET(request) {
  const ctx = await exigirNegocio();
  if (ctx instanceof Response) return ctx;
  const { negocio } = ctx;

  const url = new URL(request.url);
  const periodo = url.searchParams.get('periodo') || periodoDe();

  try {
    const membresias = await prisma.membresia.findMany({
      where: { negocioId: negocio.id, periodo },
      include: {
        cliente: { select: { id: true, nombre: true, telefono: true } },
        servicio: { select: { id: true, nombre: true, precio: true } },
      },
      orderBy: { vence: 'asc' },
    });

    return NextResponse.json({
      periodo,
      resumen: cuotasDelMes(membresias, periodo),
      cuotas: membresias,
    });
  } catch (error) {
    console.error('cuotas GET', error);
    return NextResponse.json({ error: 'Error al obtener las cuotas' }, { status: 500 });
  }
}

// POST /api/cuotas — genera las cuotas del período a partir de las del anterior
// body: { periodo? }
export async function POST(request) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const { negocio } = ctx;

  try {
    let periodo = periodoDe();
    try {
      const body = await request.json();
      if (body?.periodo) periodo = String(body.periodo);
    } catch {
      /* sin body: se usa el período actual */
    }
    if (!/^\d{4}-\d{2}$/.test(periodo)) {
      return NextResponse.json({ error: 'El período debe ser YYYY-MM' }, { status: 400 });
    }

    const previo = periodoAnterior(periodo);
    const base = await prisma.membresia.findMany({
      where: { negocioId: negocio.id, periodo: previo, estado: { not: 'CANCELADA' } },
      distinct: ['clienteId'],
    });

    if (!base.length) {
      return NextResponse.json(
        {
          error: `No hay membresías en ${previo} para renovar. Cargá las membresías del mes primero.`,
          generadas: 0,
        },
        { status: 400 }
      );
    }

    const [anio, mes] = periodo.split('-').map(Number);
    const inicio = new Date(anio, mes - 1, 1);

    const datos = base.map((m) => ({
      negocioId: negocio.id,
      clienteId: m.clienteId,
      servicioId: m.servicioId,
      periodo,
      inicio,
      vence: calcularVencimiento(inicio, 30),
      estado: 'ACTIVA',
      pagoId: null,
    }));

    const creadas = await prisma.membresia.createMany({ data: datos, skipDuplicates: true });

    return NextResponse.json({
      periodo,
      generadas: creadas.count,
      yaExistian: datos.length - creadas.count,
    });
  } catch (error) {
    console.error('cuotas POST', error);
    return NextResponse.json({ error: 'Error al generar las cuotas' }, { status: 500 });
  }
}
