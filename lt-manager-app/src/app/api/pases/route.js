import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { saldoPase, paseVigente, venceEl } from '@/lib/pases';

function serializar(pase) {
  return {
    ...pase,
    saldo: saldoPase(pase),
    vigente: paseVigente(pase),
    vencimiento: venceEl(pase),
  };
}

// GET /api/pases?clienteId= — pases del negocio (filtrando por cliente si se pasa)
export async function GET(request) {
  const ctxGuard = await exigirModulo('cobros');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const url = new URL(request.url);
    const clienteId = url.searchParams.get('clienteId');
    const where = { negocioId: negocio.id };
    if (clienteId) where.clienteId = Number(clienteId);
    const pases = await prisma.pase.findMany({
      where,
      orderBy: { creadoEn: 'desc' },
      include: { cliente: { select: { nombre: true, telefono: true } }, servicio: { select: { nombre: true } } },
    });
    return NextResponse.json(pases.map(serializar));
  } catch (error) {
    console.error('api/pases GET error', error);
    return NextResponse.json({ error: 'Error al obtener pases' }, { status: 500 });
  }
}

// POST /api/pases — vender un pase de sesiones
// body: { clienteId, nombre, servicioId?, precioTotal, cantidadTotal, vigenciaDias? }
export async function POST(request) {
  const ctxGuard = await exigirModulo('cobros');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const body = await request.json();
    const { clienteId, nombre, servicioId, precioTotal, cantidadTotal, vigenciaDias } = body;

    if (!clienteId || !precioTotal || !cantidadTotal) {
      return NextResponse.json({ error: 'Faltan datos requeridos (cliente, precio, cantidad)' }, { status: 400 });
    }
    if (Number(cantidadTotal) < 1) {
      return NextResponse.json({ error: 'La cantidad de sesiones debe ser al menos 1' }, { status: 400 });
    }

    const cliente = await prisma.cliente.findFirst({
      where: { id: Number(clienteId), negocioId: negocio.id },
    });
    if (!cliente) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });

    if (servicioId) {
      const serv = await prisma.servicio.findFirst({
        where: { id: Number(servicioId), negocioId: negocio.id },
      });
      if (!serv) return NextResponse.json({ error: 'El servicio elegido no existe' }, { status: 400 });
    }

    const monto = Number(precioTotal);

    // El pase es plata que entra: se registra como venta para que aparezca en
    // la caja y en el historial, sin tocar el stock.
    const pase = await prisma.$transaction(async (tx) => {
      const creado = await tx.pase.create({
        data: {
          negocioId: negocio.id,
          clienteId: cliente.id,
          nombre: String(nombre || '').trim() || 'Pase de sesiones',
          servicioId: servicioId ? Number(servicioId) : null,
          precioTotal: monto,
          cantidadTotal: Number(cantidadTotal),
          vigenciaDias: vigenciaDias ? Number(vigenciaDias) : null,
        },
      });

      await tx.venta.create({
        data: {
          negocioId: negocio.id,
          metodo: String(body.metodo || 'EFECTIVO').toUpperCase(),
          items: {
            create: [
              {
                nombre: `Pase: ${creado.nombre}`,
                cantidad: 1,
                precio: monto,
              },
            ],
          },
        },
      });

      return creado;
    });
    return NextResponse.json(serializar(pase), { status: 201 });
  } catch (error) {
    console.error('api/pases POST error', error);
    return NextResponse.json({ error: 'Error al crear el pase' }, { status: 500 });
  }
}