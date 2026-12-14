import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';

// GET /api/sellos/progreso?clienteId=1 — progreso de las tarjetas de un cliente
export async function GET(request) {
  const ctx = await exigirModulo('clientes');
  if (ctx instanceof Response) return ctx;
  try {
    const { searchParams } = new URL(request.url);
    const clienteId = Number(searchParams.get('clienteId'));
    if (!clienteId) return NextResponse.json({ error: 'Falta el cliente' }, { status: 400 });

    const progresos = await prisma.progresoSello.findMany({
      where: { negocioId: ctx.negocio.id, clienteId },
      include: { tarjeta: { include: { servicio: { select: { id: true, nombre: true } } } } },
    });
    return NextResponse.json(progresos);
  } catch (error) {
    console.error('[sellos/progreso]', error);
    return NextResponse.json({ error: 'Error al obtener el progreso' }, { status: 500 });
  }
}

// POST /api/sellos/progreso — sumar un sello, canjear o reiniciar
// body: { clienteId, tarjetaId, accion: 'SELLO' | 'CANJEAR' | 'RESET' }
export async function POST(request) {
  const ctx = await exigirModulo('clientes');
  if (ctx instanceof Response) return ctx;
  try {
    const body = await request.json();
    const { clienteId, tarjetaId, accion } = body;
    if (!clienteId || !tarjetaId) {
      return NextResponse.json({ error: 'Faltan datos' }, { status: 400 });
    }

    const [tarjeta, cliente] = await Promise.all([
      prisma.tarjetaSello.findFirst({ where: { id: Number(tarjetaId), negocioId: ctx.negocio.id } }),
      prisma.cliente.findFirst({ where: { id: Number(clienteId), negocioId: ctx.negocio.id }, select: { id: true } }),
    ]);
    if (!tarjeta) return NextResponse.json({ error: 'Tarjeta no encontrada' }, { status: 404 });
    if (!cliente) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });

    const clave = { clienteId_tarjetaId: { clienteId: cliente.id, tarjetaId: tarjeta.id } };
    const actual =
      (await prisma.progresoSello.findUnique({ where: clave })) ||
      (await prisma.progresoSello.create({
        data: { negocioId: ctx.negocio.id, clienteId: cliente.id, tarjetaId: tarjeta.id },
      }));

    if (accion === 'CANJEAR') {
      if (actual.sellosActuales < tarjeta.cantidadSellos) {
        return NextResponse.json({ error: 'Todavía no completó la tarjeta' }, { status: 400 });
      }
      const actualizado = await prisma.progresoSello.update({
        where: { id: actual.id },
        data: { sellosActuales: 0, completadas: { increment: 1 } },
      });
      return NextResponse.json({ ...actualizado, completada: false, canjeada: true });
    }

    if (accion === 'RESET') {
      const actualizado = await prisma.progresoSello.update({
        where: { id: actual.id },
        data: { sellosActuales: 0 },
      });
      return NextResponse.json(actualizado);
    }

    // Por defecto: sumar un sello (hasta el máximo)
    const nuevo = Math.min(tarjeta.cantidadSellos, actual.sellosActuales + 1);
    const actualizado = await prisma.progresoSello.update({
      where: { id: actual.id },
      data: { sellosActuales: nuevo },
    });
    return NextResponse.json({
      ...actualizado,
      cantidadSellos: tarjeta.cantidadSellos,
      completada: nuevo >= tarjeta.cantidadSellos,
    });
  } catch (error) {
    console.error('[sellos/progreso]', error);
    return NextResponse.json({ error: 'Error al actualizar los sellos' }, { status: 500 });
  }
}
