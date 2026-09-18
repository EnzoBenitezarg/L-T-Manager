import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';
import { parseConfig } from '@/lib/negocioConfig';
import {
  calcularDescuentoPorPuntos,
  calcularPuntosGanados,
  calcularPuntosMaximosCanjeables,
} from '@/lib/puntos';

// GET /api/cobros — listar pagos
export async function GET() {
  const ctx = await exigirModulo('cobros');
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const pagos = await prisma.pago.findMany({
      where: { negocioId: negocio.id },
      orderBy: { fecha: 'desc' },
      include: {
        turno: {
          include: { cliente: true, servicio: true },
        },
      },
    });
    return NextResponse.json(pagos);
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener cobros' }, { status: 500 });
  }
}

// POST /api/cobros — registrar nuevo pago
export async function POST(request) {
  const ctx = await exigirModulo('cobros');
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const body = await request.json();
    const { turnoId, monto, metodo, propina, descuento, puntosCanje } = body;

    if (!turnoId || !monto || !metodo) {
      return NextResponse.json({ error: 'Faltan datos requeridos' }, { status: 400 });
    }

    const turno = await prisma.turno.findFirst({
      where: { id: Number(turnoId), negocioId: negocio.id },
      include: { profesional: true, cliente: true },
    });
    if (!turno) return NextResponse.json({ error: 'Turno no encontrado' }, { status: 404 });

    // Comisión del profesional que hizo el turno (snapshot del % al cobrar)
    const montoNum = Number(monto);
    const pct = turno.profesional?.porcentajeComision || 0;
    const comision = pct > 0 ? Number(((montoNum * pct) / 100).toFixed(2)) : 0;

    // Fidelización: acumular puntos y/o canjear como descuento dentro del mismo cobro
    const config = parseConfig(negocio.config);
    const fidelizacion = Boolean(config.fidelizacionActiva);
    const cliente = fidelizacion ? turno.cliente : null;
    const clientePuntos = Number(cliente?.puntos) || 0;

    let puntosACanjear = 0;
    let descuentoCanje = 0;
    let puntosGanados = 0;

    if (fidelizacion && cliente) {
      const pedido = Math.max(0, Math.floor(Number(puntosCanje) || 0));
      puntosACanjear = Math.min(
        pedido,
        calcularPuntosMaximosCanjeables(montoNum, clientePuntos, config)
      );
      descuentoCanje =
        puntosACanjear > 0 ? calcularDescuentoPorPuntos(puntosACanjear, config) : 0;
      const baseGanancia = Math.max(0, montoNum - descuentoCanje);
      puntosGanados = calcularPuntosGanados(baseGanancia, config);
    }

    // Registrar pago y actualizar turno a completado si no lo estaba
    const operaciones = [
      prisma.pago.create({
        data: {
          turnoId: Number(turnoId),
          negocioId: negocio.id,
          monto: montoNum,
          metodo: metodo,
          propina: Number(propina) || 0,
          descuento: Number(descuento) + descuentoCanje,
          comision,
          profesionalId: turno.profesionalId,
        },
        include: { turno: { include: { cliente: true, servicio: true } } },
      }),
      prisma.turno.update({
        where: { id: Number(turnoId) },
        data: { estado: 'COMPLETADO' },
      }),
    ];

    if (fidelizacion && cliente) {
      if (puntosGanados > 0) {
        operaciones.push(
          prisma.movimientoPuntos.create({
            data: {
              negocioId: negocio.id,
              clienteId: cliente.id,
              tipo: 'ACUMULACION',
              puntos: puntosGanados,
              montoEquivalente: montoNum - descuentoCanje,
              descripcion: `Cobro ${metodo} — ${turno.servicio?.nombre || 'turno'}`,
            },
          }),
          prisma.cliente.update({
            where: { id: cliente.id },
            data: { puntos: { increment: puntosGanados } },
          })
        );
      }
      if (puntosACanjear > 0) {
        operaciones.push(
          prisma.movimientoPuntos.create({
            data: {
              negocioId: negocio.id,
              clienteId: cliente.id,
              tipo: 'CANJE',
              puntos: puntosACanjear,
              montoEquivalente: descuentoCanje,
              descripcion: `Canje de puntos en cobro de ${turno.servicio?.nombre || 'turno'}`,
            },
          }),
          prisma.cliente.update({
            where: { id: cliente.id },
            data: { puntos: { decrement: puntosACanjear } },
          })
        );
      }
    }

    const [pago] = await prisma.$transaction(operaciones);

    // Tarjetas de sellos: sumar un sello en cada tarjeta activa que aplique al servicio
    const sellos = [];
    try {
      const tarjetas = await prisma.tarjetaSello.findMany({
        where: {
          negocioId: negocio.id,
          activa: true,
          OR: [{ servicioId: null }, { servicioId: turno.servicioId }],
        },
      });
      for (const tarjeta of tarjetas) {
        const clave = { clienteId_tarjetaId: { clienteId: turno.clienteId, tarjetaId: tarjeta.id } };
        let prog = await prisma.progresoSello.findUnique({ where: clave });
        if (!prog) {
          prog = await prisma.progresoSello.create({
            data: {
              negocioId: negocio.id,
              clienteId: turno.clienteId,
              tarjetaId: tarjeta.id,
              sellosActuales: Math.min(1, tarjeta.cantidadSellos),
            },
          });
        } else if (prog.sellosActuales < tarjeta.cantidadSellos) {
          prog = await prisma.progresoSello.update({
            where: { id: prog.id },
            data: { sellosActuales: prog.sellosActuales + 1 },
          });
        }
        sellos.push({
          tarjetaId: tarjeta.id,
          nombre: tarjeta.nombre,
          recompensa: tarjeta.recompensa,
          sellosActuales: prog.sellosActuales,
          cantidadSellos: tarjeta.cantidadSellos,
          completada: prog.sellosActuales >= tarjeta.cantidadSellos,
        });
      }
    } catch {}

    return NextResponse.json({ ...pago, sellos }, { status: 201 });
  } catch (error) {
    if (error.code === 'P2002') {
      return NextResponse.json({ error: 'Ya existe un pago para este turno' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al registrar cobro' }, { status: 500 });
  }
}

// PATCH /api/cobros — acciones alternativas (marcar como deuda / quitar deuda)
// body: { turnoId, accion: 'FALTA_PAGAR' | 'CANCELAR_DEUDA' }
export async function PATCH(request) {
  const ctx = await exigirModulo('cobros');
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const body = await request.json();
    const { turnoId, accion } = body;
    if (!turnoId) return NextResponse.json({ error: 'Falta turno' }, { status: 400 });

    const turno = await prisma.turno.findFirst({
      where: { id: Number(turnoId), negocioId: negocio.id },
      include: { servicio: true },
    });
    if (!turno) return NextResponse.json({ error: 'Turno no encontrado' }, { status: 404 });

    const deuda = await prisma.deuda.findFirst({
      where: { turnoId: turno.id, negocioId: negocio.id },
    });

    if (accion === 'FALTA_PAGAR') {
      const operaciones = [
        prisma.turno.update({ where: { id: turno.id }, data: { estado: 'FALTA_PAGAR' } }),
      ];
      if (!deuda && turno.servicio && turno.servicio.precio > 0) {
        operaciones.push(
          prisma.deuda.create({
            data: {
              negocioId: negocio.id,
              clienteId: turno.clienteId,
              concepto: turno.servicio.nombre,
              total: turno.servicio.precio,
              saldo: turno.servicio.precio,
              turnoId: turno.id,
            },
          })
        );
      }
      await prisma.$transaction(operaciones);
    } else {
      const operaciones = [
        prisma.turno.update({ where: { id: turno.id }, data: { estado: 'PENDIENTE' } }),
      ];
      if (deuda) {
        operaciones.push(
          prisma.deuda.update({ where: { id: deuda.id }, data: { estado: 'PAGADA', saldo: 0 } })
        );
      }
      await prisma.$transaction(operaciones);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: 'Error al actualizar cobro' }, { status: 500 });
  }
}
