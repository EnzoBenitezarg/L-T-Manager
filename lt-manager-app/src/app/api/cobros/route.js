import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';
import { parseConfig } from '@/lib/negocioConfig';
import { topeDisponibleDe, formatearTope } from '@/lib/fiados';
import {
  calcularDescuentoPorPuntos,
  calcularPuntosGanados,
  calcularPuntosMaximosCanjeables,
} from '@/lib/puntos';
import { deshacerFiado, NoSePuede } from '@/lib/anulaciones';
import { paseVigente, saldoPase } from '@/lib/pases';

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
    console.error('[cobros]', error);
    return NextResponse.json({ error: 'Error al obtener cobros' }, { status: 500 });
  }
}

// Devuelve stock reservado si el cobro no llega a concretarse (compensación
// de la reserva condicional). Best-effort: un fallo acá solo deja un ajuste
// manual en Kardex, nunca tira la venta.
async function devolverStock(items) {
  for (const i of items) {
    try {
      await prisma.producto.update({
        where: { id: i.id },
        data: { stock: { increment: i.cantidad } },
      });
    } catch (error) {
      console.error('No se pudo devolver stock tras un cobro fallido:', error);
    }
  }
}

// POST /api/cobros — registrar nuevo pago
export async function POST(request) {
  const ctx = await exigirModulo('cobros');
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  // Reserva de stock de esta ejecución: se compensa si el cobro no se concreta.
  const stockReservado = [];
  let ventaConfirmada = false;
  try {
    const body = await request.json();
    const {
      turnoId,
      monto,
      metodo,
      propina,
      descuento,
      puntosCanje,
      desglose,
      paseId,
      // Parte que queda debiendo, y cliente + servicio cuando no hubo turno.
      fiado,
      clienteId,
      servicioId,
      // F21: venta opcional de productos ligada al comprobante del turno
      productos,
    } = body;

    const fiadoNum = Math.max(0, Math.round((Number(fiado) || 0) * 100) / 100);

    if (!turnoId && !(clienteId && servicioId)) {
      return NextResponse.json({ error: 'Faltan datos requeridos' }, { status: 400 });
    }
    if (!paseId && ((!monto && !fiadoNum) || !metodo)) {
      return NextResponse.json({ error: 'Faltan datos requeridos' }, { status: 400 });
    }

    let turno;
    if (turnoId) {
      turno = await prisma.turno.findFirst({
        where: { id: Number(turnoId), negocioId: negocio.id },
        include: { profesional: true, cliente: true, servicio: true, deuda: true },
      });
      if (!turno) return NextResponse.json({ error: 'Turno no encontrado' }, { status: 404 });
    } else {
      // Vino sin turno: se anota uno ya hecho junto con el cobro, en la misma transacción.
      const [cliente, servicio] = await Promise.all([
        prisma.cliente.findFirst({ where: { id: Number(clienteId), negocioId: negocio.id } }),
        prisma.servicio.findFirst({ where: { id: Number(servicioId), negocioId: negocio.id } }),
      ]);
      if (!cliente || !servicio) {
        return NextResponse.json({ error: 'Cliente o servicio no encontrado' }, { status: 404 });
      }
      turno = { id: null, clienteId: cliente.id, servicioId: servicio.id, profesionalId: null, cliente, servicio };
    }

    if (fiadoNum) {
      if (paseId) return NextResponse.json({ error: 'Un pase no puede quedar fiado' }, { status: 400 });
      if (turno.deuda) return NextResponse.json({ error: 'Ese turno ya tiene un fiado anotado' }, { status: 400 });
      const tope = await topeDisponibleDe(prisma, turno.cliente, negocio.id, parseConfig(negocio.config).fiados);
      const errorTope = formatearTope(tope, fiadoNum);
      if (errorTope) return NextResponse.json({ error: errorTope }, { status: 400 });
    }

    // Pase de sesiones: el turno se cobra con una sesión del pase (monto 0).
    let paseUsado = null;
    if (paseId) {
      paseUsado = await prisma.pase.findFirst({
        where: { id: Number(paseId), negocioId: negocio.id, activo: true },
      });
      if (!paseUsado) return NextResponse.json({ error: 'Pase no encontrado' }, { status: 404 });
      if (!paseVigente(paseUsado)) {
        return NextResponse.json({ error: 'El pase no está vigente o no tiene sesiones' }, { status: 400 });
      }
      if (paseUsado.servicioId && paseUsado.servicioId !== turno.servicioId) {
        return NextResponse.json({ error: 'El pase no aplica a este servicio' }, { status: 400 });
      }
      if (saldoPase(paseUsado) <= 0) {
        return NextResponse.json({ error: 'El pase ya no tiene sesiones disponibles' }, { status: 400 });
      }
    }

    // F21: venta opcional de productos ligada al comprobante del turno
    const itemsVenta = [];
    const pendientesPorProducto = {};
    const listaVenta = Array.isArray(productos)
      ? productos.filter((p) => p && p.productoId && Number(p.cantidad) > 0)
      : [];
    if (listaVenta.length > 0) {
      const ids = [...new Set(listaVenta.map((p) => Number(p.productoId)))];
      const catalogo = await prisma.producto.findMany({
        where: { id: { in: ids }, negocioId: negocio.id },
      });
      const porId = new Map(catalogo.map((p) => [p.id, p]));
      for (const p of listaVenta) {
        const producto = porId.get(Number(p.productoId));
        if (!producto) {
          return NextResponse.json(
            { error: `Producto no encontrado (id ${p.productoId})` },
            { status: 400 }
          );
        }
        const cantidad = Math.max(1, Math.floor(Number(p.cantidad)));
        const pendiente = (pendientesPorProducto[producto.id] || 0) + cantidad;
        pendientesPorProducto[producto.id] = pendiente;
        if (producto.stock < pendiente) {
          // Aviso rápido (el stock lo termina de decidir la reserva condicional).
          return NextResponse.json(
            {
              error: `Stock insuficiente para ${producto.nombre} (pedido: ${pendiente}, disponible: ${producto.stock})`,
            },
            { status: 400 }
          );
        }
        // Precio server-side: solo los valores del catálogo (normal o
        // mayorista). Cualquier otro número que mande el cliente se ignora.
        const precioCliente = Math.round(Number(p.precio) * 100) / 100;
        const preciosDelCatalogo = [Number(producto.precio), Number(producto.precioMayorista)]
          .filter((v) => Number.isFinite(v))
          .map((v) => Math.round(v * 100) / 100);
        const precio = preciosDelCatalogo.includes(precioCliente)
          ? precioCliente
          : Number(producto.precio);
        itemsVenta.push({
          productoId: producto.id,
          nombre: producto.nombre,
          cantidad,
          precio,
          costo: producto.costo ?? null,
          stockAnterior: producto.stock,
        });
      }
    }

    const conPase = !!paseUsado;
    const montoNum = conPase ? 0 : Number(monto);
    // Quedó todo fiado: no hay pago, solo la deuda.
    const todoFiado = !conPase && !(montoNum > 0) && fiadoNum > 0;
    if (todoFiado && itemsVenta.length) {
      return NextResponse.json({ error: 'Los productos se cobran aparte del fiado' }, { status: 400 });
    }
    if (!conPase && !todoFiado && !(montoNum > 0)) {
      return NextResponse.json({ error: 'El monto tiene que ser mayor a cero' }, { status: 400 });
    }
    const metodoFinal = conPase ? 'PASE' : metodo;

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

    let desgloseFinal = null;
    if (!conPase && metodo === 'MIXTO') {
      const partes = Array.isArray(desglose)
        ? desglose.filter((p) => p && p.metodo && Number(p.monto) > 0)
        : [];
      const suma = Math.round(partes.reduce((s, p) => s + Number(p.monto), 0) * 100) / 100;
      const montoRed = Math.round(montoNum * 100) / 100;
      // Las partes suman el precio de lista o lo que de verdad paga el cliente
      // (lista menos descuento y canje). Lo segundo es lo que cuenta la caja.
      const netoRed = Math.round((montoNum - (Number(descuento) || 0) - descuentoCanje) * 100) / 100;
      if (partes.length < 2 || (suma !== montoRed && suma !== netoRed)) {
        return NextResponse.json(
          { error: 'El desglose debe tener al menos 2 métodos y sumar el monto total' },
          { status: 400 }
        );
      }
      desgloseFinal = JSON.stringify(
        partes.map((p) => ({
          metodo: p.metodo,
          monto: Math.round(Number(p.monto) * 100) / 100,
        }))
      );
    }

    // Reserva de stock con decremento condicional: solo baja si de verdad
    // alcanza, así dos cobros simultáneos no pueden dejar stock negativo.
    // Si algo falla después (stock justo, transacción, validaciones), se
    // devuelve lo reservado.
    for (const i of itemsVenta) {
      const reserva = await prisma.producto.updateMany({
        where: { id: i.productoId, negocioId: negocio.id, stock: { gte: i.cantidad } },
        data: { stock: { decrement: i.cantidad } },
      });
      if (reserva.count === 0) {
        await devolverStock(stockReservado);
        stockReservado.length = 0;
        return NextResponse.json(
          { error: `Stock insuficiente para ${i.nombre}: otro cobro lo agotó al mismo tiempo` },
          { status: 400 }
        );
      }
      stockReservado.push({ id: i.productoId, cantidad: i.cantidad });
      // Stock real post-reserva para el Kardex (pudo cambiar por concurrencia).
      const post = await prisma.producto.findUnique({
        where: { id: i.productoId },
        select: { stock: true },
      });
      i.stockAnterior = (post?.stock ?? 0) + i.cantidad;
    }

    // Comisión del profesional que hizo el turno (snapshot del % al cobrar)
    const pct = turno.profesional?.porcentajeComision || 0;
    const comision = pct > 0 ? Number(((montoNum * pct) / 100).toFixed(2)) : 0;

    const { pago, venta, turnoId: turnoCobrado } = await prisma.$transaction(
      async (tx) => {
        let idTurno = turno.id;
        if (!idTurno) {
          const inicio = new Date(Date.now() - (turno.servicio.duracion || 0) * 60000);
          const anotado = await tx.turno.create({
            data: {
              negocioId: negocio.id,
              clienteId: turno.clienteId,
              servicioId: turno.servicioId,
              fecha: inicio,
              estado: 'COMPLETADO',
            },
          });
          idTurno = anotado.id;
        }

        if (fiadoNum) {
          await tx.deuda.create({
            data: {
              negocioId: negocio.id,
              clienteId: turno.clienteId,
              turnoId: idTurno,
              concepto: turno.servicio?.nombre || 'Turno',
              total: fiadoNum,
              saldo: fiadoNum,
            },
          });
        }
        if (todoFiado) {
          await tx.turno.update({ where: { id: idTurno }, data: { estado: 'FALTA_PAGAR' } });
          return { pago: null, venta: null, turnoId: idTurno };
        }

        // Registrar pago y actualizar turno a completado si no lo estaba
        const operaciones = [
          tx.pago.create({
            data: {
              turnoId: idTurno,
              negocioId: negocio.id,
              monto: montoNum,
              metodo: metodoFinal,
              propina: Number(propina) || 0,
              descuento: (Number(descuento) || 0) + descuentoCanje,
              comision,
              desglose: desgloseFinal,
              profesionalId: turno.profesionalId,
            },
            include: { turno: { include: { cliente: true, servicio: true } } },
          }),
          tx.turno.update({
            where: { id: idTurno },
            data: { estado: 'COMPLETADO' },
          }),
        ];

        if (fidelizacion && cliente) {
          if (puntosGanados > 0) {
            operaciones.push(
              tx.movimientoPuntos.create({
                data: {
                  negocioId: negocio.id,
                  clienteId: cliente.id,
                  tipo: 'ACUMULACION',
                  puntos: puntosGanados,
                  montoEquivalente: montoNum - descuentoCanje,
                  descripcion: `Cobro ${metodo}: ${turno.servicio?.nombre || 'turno'}`,
                },
              }),
              tx.cliente.update({
                where: { id: cliente.id },
                data: { puntos: { increment: puntosGanados } },
              })
            );
          }
          if (puntosACanjear > 0) {
            operaciones.push(
              tx.movimientoPuntos.create({
                data: {
                  negocioId: negocio.id,
                  clienteId: cliente.id,
                  tipo: 'CANJE',
                  puntos: puntosACanjear,
                  montoEquivalente: descuentoCanje,
                  descripcion: `Canje de puntos en cobro de ${turno.servicio?.nombre || 'turno'}`,
                },
              }),
              tx.cliente.update({
                where: { id: cliente.id },
                data: { puntos: { decrement: puntosACanjear } },
              })
            );
          }
        }

        if (conPase && paseUsado) {
          operaciones.push(
            tx.paseUso.create({
              data: { paseId: paseUsado.id, turnoId: idTurno },
            }),
            tx.pase.update({
              where: { id: paseUsado.id },
              data: { cantidadUsada: { increment: 1 } },
            })
          );
        }

        // F21: registrar la venta de productos en la misma transacción (comprobante ligado al turno)
        let indiceVenta = -1;
        if (itemsVenta.length > 0) {
          indiceVenta = operaciones.length;
          const itemsVentaConPrecio = itemsVenta.map((i) => ({
            productoId: i.productoId,
            nombre: i.nombre,
            cantidad: i.cantidad,
            precio: i.precio,
            costo: i.costo,
          }));
          operaciones.push(
            tx.venta.create({
              data: {
                negocioId: negocio.id,
                turnoId: idTurno,
                metodo: metodoFinal,
                items: { create: itemsVentaConPrecio },
              },
            }),
            ...itemsVenta.map((i) =>
              tx.movimientoStock.create({
                data: {
                  negocioId: negocio.id,
                  productoId: i.productoId,
                  tipo: 'VENTA',
                  cantidad: -i.cantidad,
                  stockResultante: i.stockAnterior - i.cantidad,
                  referencia: `Venta en cobro de turno ${idTurno}`,
                },
              })
            )
            // El descuento de stock en sí ya lo hizo la reserva condicional.
          );
        }

        // Cada operación se ejecuta al esperarla, dentro de la transacción.
        const resultados = [];
        for (const operacion of operaciones) resultados.push(await operacion);
        return { pago: resultados[0], venta: indiceVenta >= 0 ? resultados[indiceVenta] : null, turnoId: idTurno };
      },
      { timeout: 15000 }
    );
    ventaConfirmada = true;

    // Tarjetas de sellos: sumar un sello en cada tarjeta activa que aplique al servicio
    const sellos = [];
    try {
      const tarjetas = !pago ? [] : await prisma.tarjetaSello.findMany({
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

    return NextResponse.json({ ...pago, turnoId: turnoCobrado, sellos, pase: conPase ? paseUsado : null, ventaId: venta?.id ?? null }, { status: 201 });
  } catch (error) {
    // Si el cobro no se concretó, el stock reservado vuelve a su lugar.
    if (!ventaConfirmada && stockReservado.length > 0) {
      await devolverStock(stockReservado);
    }
    if (error.code === 'P2002') {
      return NextResponse.json({ error: 'Ya existe un pago para este turno' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al registrar cobro' }, { status: 500 });
  }
}

// PATCH /api/cobros — acciones alternativas (marcar como deuda / quitar deuda)
// body: { turnoId, accion: 'FALTA_PAGAR' | 'CANCELAR_DEUDA' | 'DESHACER_FIADO' }
export async function PATCH(request) {
  const ctx = await exigirModulo('cobros');
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const body = await request.json();
    const { turnoId, accion } = body;
    if (!turnoId) return NextResponse.json({ error: 'Falta turno' }, { status: 400 });

    if (accion === 'DESHACER_FIADO') {
      await prisma.$transaction((tx) => deshacerFiado(tx, { turnoId: Number(turnoId), negocioId: negocio.id }), { timeout: 15000 });
      return NextResponse.json({ ok: true });
    }

    const turno = await prisma.turno.findFirst({
      where: { id: Number(turnoId), negocioId: negocio.id },
      include: { servicio: true, cliente: true },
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
        if (turno.cliente) {
          const fiados = parseConfig(negocio.config).fiados;
          const tope = await topeDisponibleDe(prisma, turno.cliente, negocio.id, fiados);
          const errorTope = formatearTope(tope, turno.servicio.precio);
          if (errorTope) {
            return NextResponse.json(
              { error: errorTope, turnoAbierto: true },
              { status: 400 }
            );
          }
        }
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
    if (error instanceof NoSePuede) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error('[cobros]', error);
    return NextResponse.json({ error: 'Error al actualizar cobro' }, { status: 500 });
  }
}
