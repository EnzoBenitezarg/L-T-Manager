import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirNegocio, exigirAdmin } from '@/lib/apiSegura';
import { periodoDe, calcularVencimiento } from '@/lib/membresia';

// GET /api/membresias?periodo=YYYY-MM — membresías del período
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
        cliente: { select: { id: true, nombre: true, telefono: true, estadoSocio: true } },
        servicio: { select: { id: true, nombre: true, precio: true, duracion: true } },
      },
      orderBy: { vence: 'asc' },
    });
    return NextResponse.json({ periodo, membresias });
  } catch (error) {
    console.error('membresias GET', error);
    return NextResponse.json({ error: 'Error al obtener membresías' }, { status: 500 });
  }
}

// POST /api/membresias — alta o renovación de una membresía
// body: { clienteId, servicioId, inicio?, dias?, cobrar?, metodo?, monto? }
export async function POST(request) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const { negocio } = ctx;

  try {
    const body = await request.json();
    const clienteId = Number(body.clienteId);
    const servicioId = Number(body.servicioId);
    if (!clienteId || !servicioId) {
      return NextResponse.json({ error: 'Elegí el socio y el plan' }, { status: 400 });
    }

    const [cliente, servicio] = await Promise.all([
      prisma.cliente.findFirst({ where: { id: clienteId, negocioId: negocio.id } }),
      prisma.servicio.findFirst({ where: { id: servicioId, negocioId: negocio.id } }),
    ]);
    if (!cliente) return NextResponse.json({ error: 'Socio no encontrado' }, { status: 404 });
    if (!servicio) return NextResponse.json({ error: 'Plan no encontrado' }, { status: 404 });

    const inicio = body.inicio ? new Date(body.inicio) : new Date();
    if (Number.isNaN(inicio.getTime())) {
      return NextResponse.json({ error: 'La fecha de inicio no es válida' }, { status: 400 });
    }
    const dias = Number(body.dias) > 0 ? Number(body.dias) : Number(servicio.duracion) || 30;
    const vence = calcularVencimiento(inicio, dias);
    const periodo = body.periodo || periodoDe(inicio);
    const cobrar = body.cobrar === true;
    const metodo = typeof body.metodo === 'string' && body.metodo ? body.metodo : 'EFECTIVO';
    const monto = Number.isFinite(Number(body.monto)) && body.monto !== '' && body.monto != null
      ? Number(body.monto)
      : Number(servicio.precio);

    const resultado = await prisma.$transaction(async (tx) => {
      let pagoId = null;
      if (cobrar) {
        // El modelo de pagos exige un turno: se registra un turno completado
        // en la fecha de alta, igual que /api/cobros/cuota.
        const turno = await tx.turno.create({
          data: {
            negocioId: negocio.id,
            clienteId,
            servicioId,
            fecha: inicio,
            estado: 'COMPLETADO',
          },
        });
        const pago = await tx.pago.create({
          data: {
            turnoId: turno.id,
            negocioId: negocio.id,
            monto,
            metodo,
            propina: 0,
            descuento: 0,
          },
        });
        pagoId = pago.id;
      }

      return tx.membresia.create({
        data: {
          negocioId: negocio.id,
          clienteId,
          servicioId,
          periodo,
          inicio,
          vence,
          estado: 'ACTIVA',
          pagoId,
        },
        include: {
          cliente: { select: { id: true, nombre: true } },
          servicio: { select: { id: true, nombre: true } },
        },
      });
    });

    return NextResponse.json(resultado, { status: 201 });
  } catch (error) {
    if (error.code === 'P2002') {
      return NextResponse.json(
        { error: 'Ese socio ya tiene una membresía en este período', codigo: 'PERIODO_DUPLICADO' },
        { status: 409 }
      );
    }
    console.error('membresias POST', error);
    return NextResponse.json({ error: 'Error al crear la membresía' }, { status: 500 });
  }
}
