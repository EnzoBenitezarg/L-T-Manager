// Volver atrás una venta o un cobro sin dejar nada suelto. Todo corre dentro de la
// transacción (tx) que abre la ruta. Los cobros no guardan qué puntos, sellos o deuda
// crearon, así que se buscan por cliente y por momento: se escriben juntos.

export const MINUTOS_PARA_DESHACER = 10;
const JUNTO = 20_000; // lo más que puede tardar un cobro en guardarse entero

const ms = (f) => new Date(f).getTime();

export const llegaATiempo = (fecha, ahora = new Date()) => ms(ahora) - ms(fecha) <= MINUTOS_PARA_DESHACER * 60_000;

export const juntoA = (fecha, otra) => Math.abs(ms(fecha) - ms(otra)) <= JUNTO;

// "Vino sin turno": el cobro anotó un turno que empezó justo `duracion` minutos antes de crearse.
export function nacioConElCobro(turno, fechaCobro) {
  const inicio = ms(turno.creadoEn) - (turno.servicio?.duracion || 0) * 60_000;
  return juntoA(turno.creadoEn, fechaCobro) && Math.abs(inicio - ms(turno.fecha)) <= 5_000;
}

// Un motivo que se le puede mostrar a la persona (las rutas lo devuelven como 400).
export class NoSePuede extends Error {}

export async function anularVenta(tx, { venta, negocioId, motivo }) {
  const marcada = await tx.venta.updateMany({
    where: { id: venta.id, negocioId, anulado: false },
    data: { anulado: true, motivoAnulacion: motivo, anuladoEn: new Date() },
  });
  if (marcada.count === 0) throw new NoSePuede('La venta ya fue anulada');

  const movimientos = [];
  for (const item of venta.items) {
    if (!item.productoId) continue;
    const producto = await tx.producto.findFirst({ where: { id: item.productoId, negocioId } });
    if (!producto) continue;
    const { stock } = await tx.producto.update({
      where: { id: producto.id },
      data: { stock: { increment: item.cantidad } },
      select: { stock: true },
    });
    movimientos.push({
      tipo: 'DEVOLUCION',
      cantidad: item.cantidad,
      stockResultante: stock,
      referencia: `Devolución venta #${venta.id}`,
      negocioId,
      productoId: producto.id,
    });
  }
  if (movimientos.length) await tx.movimientoStock.createMany({ data: movimientos });
}

const TURNO_ENTERO = { include: { servicio: true, deuda: { include: { abonos: true } } } };

// Deja el turno como antes: lo borra si nació con el cobro, o vuelve a quedar por cobrar.
async function devolverTurno(tx, turno, fecha, sigueDebiendo) {
  if (nacioConElCobro(turno, fecha)) await tx.turno.delete({ where: { id: turno.id } });
  else await tx.turno.update({ where: { id: turno.id }, data: { estado: sigueDebiendo ? 'FALTA_PAGAR' : 'PENDIENTE' } });
}

export async function deshacerCobro(tx, { pagoId, negocioId }) {
  const pago = await tx.pago.findFirst({ where: { id: pagoId, negocioId }, include: { turno: TURNO_ENTERO } });
  if (!pago) throw new NoSePuede('Ese cobro ya no está');
  if (pago.mpPaymentId || pago.metodo === 'MERCADO_PAGO') throw new NoSePuede('Se pagó por MercadoPago: la devolución se hace desde ahí');
  if (!llegaATiempo(pago.fecha)) throw new NoSePuede(`Pasaron más de ${MINUTOS_PARA_DESHACER} minutos: ese cobro ya no se puede deshacer`);

  const { turno } = pago;
  const { clienteId } = turno;
  const desde = new Date(ms(pago.fecha) - JUNTO);
  const hasta = new Date(ms(pago.fecha) + JUNTO);

  // Primero el pago: si dos personas tocan Deshacer a la vez, la segunda se frena acá.
  const { count } = await tx.pago.deleteMany({ where: { id: pago.id, negocioId } });
  if (!count) throw new NoSePuede('Ese cobro ya no está');

  // Puntos que sumó o canjeó.
  for (const [tipo, empieza, signo] of [['ACUMULACION', 'Cobro ', -1], ['CANJE', 'Canje de puntos en cobro', 1]]) {
    const mov = await tx.movimientoPuntos.findFirst({
      where: { negocioId, clienteId, tipo, descripcion: { startsWith: empieza }, creadoEn: { gte: new Date(ms(pago.fecha) - 1000), lte: hasta } },
      orderBy: { creadoEn: 'asc' },
    });
    if (!mov) continue;
    await tx.movimientoPuntos.delete({ where: { id: mov.id } });
    await tx.cliente.update({ where: { id: clienteId }, data: { puntos: { increment: signo * mov.puntos } } });
  }

  // Un sello menos en cada tarjeta que se selló con este cobro.
  await tx.progresoSello.updateMany({
    where: {
      negocioId,
      clienteId,
      sellosActuales: { gt: 0 },
      actualizadoEn: { gte: pago.fecha, lte: hasta },
      tarjeta: { OR: [{ servicioId: null }, { servicioId: turno.servicioId }] },
    },
    data: { sellosActuales: { decrement: 1 } },
  });

  // La sesión vuelve al pase.
  for (const uso of await tx.paseUso.findMany({ where: { turnoId: turno.id } })) {
    await tx.paseUso.delete({ where: { id: uso.id } });
    await tx.pase.update({ where: { id: uso.paseId }, data: { cantidadUsada: { decrement: 1 } } });
  }

  // Los productos que se llevó en el mismo cobro vuelven al stock.
  const ventas = await tx.venta.findMany({
    where: { negocioId, turnoId: turno.id, anulado: false, fecha: { gte: desde, lte: hasta } },
    include: { items: true },
  });
  for (const venta of ventas) await anularVenta(tx, { venta, negocioId, motivo: 'Se deshizo el cobro' });

  // La parte que quedó fiada en este cobro. Una deuda de antes no se toca.
  const { deuda } = turno;
  const deudaDelCobro = deuda && juntoA(deuda.creadoEn, pago.fecha);
  if (deudaDelCobro) {
    if (deuda.abonos.length) throw new NoSePuede('Ya pagó parte de ese fiado: no se puede deshacer');
    await tx.deuda.delete({ where: { id: deuda.id } });
  }
  await devolverTurno(tx, turno, pago.fecha, deuda && !deudaDelCobro && deuda.estado === 'ABIERTA');
}

export async function deshacerFiado(tx, { turnoId, negocioId }) {
  const turno = await tx.turno.findFirst({ where: { id: turnoId, negocioId }, ...TURNO_ENTERO });
  const deuda = turno?.deuda;
  if (!deuda) throw new NoSePuede('Esa deuda ya no está');
  if (deuda.abonos.length) throw new NoSePuede('Ya pagó parte de ese fiado: no se puede deshacer');
  if (!llegaATiempo(deuda.creadoEn)) throw new NoSePuede(`Pasaron más de ${MINUTOS_PARA_DESHACER} minutos: ya no se puede deshacer`);
  await tx.deuda.delete({ where: { id: deuda.id } });
  await devolverTurno(tx, turno, deuda.creadoEn, false);
}
