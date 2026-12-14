// Acciones de plata de Milo: cobrar, vender, fiado y caja.
//
// Cada función recibe los datos ya validados por iaHerramientas y devuelve
// { cuerpo, detalle, resumen } o { error }. Las cuentas se hacen acá y no en el
// modelo: la IA dice qué pasó y cuánto pagaron, el servidor calcula el resto.

import prisma from './prisma';
import { redondear } from './ingresos';

export const METODOS_PAGO = ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA', 'MERCADO_PAGO'];
export const RESTOS = ['FIADO', 'DESCUENTO', 'PROPINA'];

const NOMBRE_METODO = {
  EFECTIVO: 'en efectivo',
  TRANSFERENCIA: 'por transferencia',
  TARJETA: 'con tarjeta',
  MERCADO_PAGO: 'por Mercado Pago',
};

const plata = (n) => `$${Number(n).toLocaleString('es-AR')}`;
const fila = (etiqueta, valor) => ({ etiqueta, valor });

function hoy() {
  const inicio = new Date();
  inicio.setHours(0, 0, 0, 0);
  const fin = new Date(inicio);
  fin.setDate(fin.getDate() + 1);
  return { gte: inicio, lt: fin };
}

const hora = (f) => new Date(f).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });

const CON_TURNO = {
  id: true,
  fecha: true,
  estado: true,
  senia: true,
  cliente: { select: { nombre: true } },
  servicio: { select: { id: true, nombre: true, precio: true } },
  pago: { select: { id: true } },
  deuda: { select: { id: true } },
};

/**
 * Reparte lo pagado contra lo que había que cobrar. Puro.
 * Si no coinciden y nadie dijo por qué, devuelve error: preguntar es mejor que adivinar.
 */
export function calcularCobro({ precio, pagado, resto }) {
  const pago = pagado ?? precio;
  const dif = redondear(precio - pago);

  if (dif === 0) return { monto: precio, descuento: 0, propina: 0, fiado: 0 };
  if (dif > 0) {
    if (resto === 'FIADO') return { monto: pago, descuento: 0, propina: 0, fiado: dif };
    if (resto === 'DESCUENTO') return { monto: precio, descuento: dif, propina: 0, fiado: 0 };
    return { error: `sale ${plata(precio)} y pagó ${plata(pago)}. ¿Los ${plata(dif)} que faltan quedan fiados o son descuento?` };
  }
  if (resto === 'PROPINA') return { monto: precio, descuento: 0, propina: -dif, fiado: 0 };
  return { error: `sale ${plata(precio)} y pagó ${plata(pago)}. ¿Los ${plata(-dif)} de más son propina?` };
}

// Busca qué se cobra: el turno indicado, el turno de hoy del cliente o algo sin turno.
async function buscarQueCobrar({ negocioId, datos, refs }) {
  if (refs.turno) {
    const turno = await prisma.turno.findFirst({
      where: { id: refs.turno.registro.id, negocioId },
      select: CON_TURNO,
    });
    if (!turno) return { error: 'no encontré ese turno' };
    if (turno.pago) return { error: `el turno de ${turno.cliente.nombre} ya está cobrado` };
    if (turno.deuda) return { error: `el turno de ${turno.cliente.nombre} ya quedó fiado. Dime que pagó lo que debía` };
    if (turno.estado === 'CANCELADO') return { error: `el turno de ${turno.cliente.nombre} está cancelado` };
    return { turno };
  }

  if (!refs.cliente) return { error: '¿a quién le cobro?' };
  const nombre = refs.cliente.registro.nombre;
  // Cliente que se crea en la misma tarjeta: no puede tener turnos todavía.
  if (refs.cliente.registro.nuevo) {
    if (!refs.servicio) return { error: `¿qué se hizo ${nombre}?` };
    return { servicio: refs.servicio.registro };
  }

  const deHoy = await prisma.turno.findMany({
    where: { negocioId, clienteId: datos.clienteId, fecha: hoy(), estado: { notIn: ['CANCELADO', 'NO_SHOW'] } },
    orderBy: { fecha: 'asc' },
    select: CON_TURNO,
  });
  const posibles = datos.servicioId ? deHoy.filter((t) => t.servicio.id === datos.servicioId) : deHoy;
  const libres = posibles.filter((t) => !t.pago && !t.deuda);

  if (libres.length === 1) return { turno: libres[0] };
  if (libres.length > 1) {
    const lista = libres.map((t) => `${t.servicio.nombre} a las ${hora(t.fecha)}`).join(', ');
    return { error: `${nombre} tiene ${libres.length} turnos hoy sin cobrar (${lista}). ¿Cuál?` };
  }
  // Ya se cobró o se fió hoy: casi seguro es el mismo pedido repetido.
  if (posibles.length) return { error: `el ${posibles[0].servicio.nombre} de hoy de ${nombre} ya está anotado` };
  if (!refs.servicio) return { error: `${nombre} no tiene turnos hoy. ¿Qué se hizo?` };
  return { servicio: refs.servicio.registro };
}

export async function prepararCobro({ negocioId, datos, refs }) {
  const que = await buscarQueCobrar({ negocioId, datos, refs });
  if (que.error) return que;

  const { turno } = que;
  const servicio = turno?.servicio || que.servicio;
  const cliente = turno?.cliente.nombre || refs.cliente.registro.nombre;
  const senia = Number(turno?.senia) || 0;
  const precio = redondear(Number(servicio.precio) - senia);
  if (!(precio > 0)) return { error: `${servicio.nombre} no tiene nada para cobrar` };

  const c = calcularCobro({ precio, pagado: datos.pagado, resto: datos.resto });
  if (c.error) return { error: `${servicio.nombre} ${c.error}` };

  const metodo = datos.metodo || 'EFECTIVO';
  const entra = redondear(c.monto - c.descuento);

  const detalle = [
    fila('Cliente', cliente),
    fila('Servicio', servicio.nombre),
    fila('Turno', turno ? `${hora(turno.fecha)}` : 'sin turno, se anota hoy'),
    fila('Precio', plata(servicio.precio)),
  ];
  if (senia) detalle.push(fila('Seña ya pagada', plata(senia)));
  if (c.descuento) detalle.push(fila('Descuento', plata(c.descuento)));
  if (entra) detalle.push(fila('Cobras', `${plata(entra)} ${NOMBRE_METODO[metodo]}`));
  if (c.propina) detalle.push(fila('Propina', plata(c.propina)));
  if (c.fiado) detalle.push(fila('Queda debiendo', plata(c.fiado)));

  const partes = [];
  if (entra) partes.push(`${plata(entra)} ${NOMBRE_METODO[metodo]}`);
  if (c.propina) partes.push(`${plata(c.propina)} de propina`);
  if (c.descuento) partes.push(`${plata(c.descuento)} de descuento`);
  if (c.fiado) partes.push(`debe ${plata(c.fiado)}`);

  const destino = turno ? { turnoId: turno.id } : { clienteId: datos.clienteId, servicioId: datos.servicioId };
  return { cuerpo: { ...destino, ...c, metodo }, detalle, resumen: `${cliente}, ${servicio.nombre}: ${partes.join(', ')}` };
}

export async function prepararVenta({ negocioId, datos, refs }) {
  const producto = refs.producto.registro;
  const cantidad = datos.cantidad ?? 1;
  if (cantidad < 1) return { error: 'la cantidad tiene que ser 1 o más' };
  if (producto.stock < cantidad) return { error: `quedan ${producto.stock} de ${producto.nombre} y quieres vender ${cantidad}` };

  // Mismo precio que va a usar /api/ventas: el mayorista, si el cliente lo es.
  let precio = Number(producto.precio);
  if (refs.cliente && !refs.cliente.registro.nuevo) {
    const [cliente, conPrecio] = await Promise.all([
      prisma.cliente.findFirst({ where: { id: datos.clienteId, negocioId }, select: { esMayorista: true } }),
      prisma.producto.findFirst({ where: { id: producto.id, negocioId }, select: { precioMayorista: true } }),
    ]);
    if (cliente?.esMayorista && Number(conPrecio?.precioMayorista) > 0) precio = Number(conPrecio.precioMayorista);
  }

  const metodo = datos.metodo || 'EFECTIVO';
  const total = redondear(precio * cantidad);
  const cuerpo = { items: [{ productoId: producto.id, cantidad }], metodo, total };
  if (refs.cliente) cuerpo.clienteId = datos.clienteId;

  return {
    cuerpo,
    detalle: [
      fila('Producto', producto.nombre),
      fila('Cantidad', cantidad),
      fila('Cobras', `${plata(total)} ${NOMBRE_METODO[metodo]}`),
      fila('Stock', `${producto.stock} a ${producto.stock - cantidad}`),
    ],
    resumen: `${cantidad} ${producto.nombre}: ${plata(total)} ${NOMBRE_METODO[metodo]}`,
  };
}

export async function prepararFiado({ datos, refs }) {
  const cliente = refs.cliente.registro;
  if (!(datos.total > 0)) return { error: 'el fiado tiene que ser mayor a cero' };
  return {
    cuerpo: { clienteId: cliente.id, concepto: datos.concepto, total: datos.total },
    detalle: [fila('Cliente', cliente.nombre), fila('Por', datos.concepto), fila('Queda debiendo', plata(datos.total))],
    resumen: `${cliente.nombre} debe ${plata(datos.total)} por ${datos.concepto}`,
  };
}

export async function prepararPagoFiado({ negocioId, datos, refs }) {
  const cliente = refs.cliente.registro;
  const deudas = await prisma.deuda.findMany({
    where: { negocioId, clienteId: cliente.id, estado: 'ABIERTA' },
    select: { saldo: true },
  });
  const debe = redondear(deudas.reduce((acc, d) => acc + Number(d.saldo), 0));
  if (!(debe > 0)) return { error: `${cliente.nombre} no debe nada` };

  const monto = datos.monto ?? debe;
  if (!(monto > 0)) return { error: 'el pago tiene que ser mayor a cero' };
  if (monto > debe) return { error: `${cliente.nombre} debe ${plata(debe)} y pagaría ${plata(monto)}. Revisa el monto` };

  const metodo = datos.metodo || 'EFECTIVO';
  const queda = redondear(debe - monto);
  return {
    cuerpo: { clienteId: cliente.id, monto, metodo },
    detalle: [
      fila('Cliente', cliente.nombre),
      fila('Debía', plata(debe)),
      fila('Cobras', `${plata(monto)} ${NOMBRE_METODO[metodo]}`),
      fila('Queda debiendo', queda ? plata(queda) : 'nada'),
    ],
    resumen: `${cliente.nombre} paga ${plata(monto)} ${NOMBRE_METODO[metodo]}, ${queda ? `debe ${plata(queda)}` : 'no debe más'}`,
  };
}

export async function prepararCaja({ negocioId, datos }) {
  if (datos.apertura === undefined && datos.conteoReal === undefined) {
    return { error: '¿con cuánta plata abres o cuánto contaste al cerrar?' };
  }
  const actual = await prisma.caja.findFirst({
    where: { negocioId, fecha: hoy() },
    select: { apertura: true, conteoReal: true },
  });

  const detalle = [];
  const anotar = (etiqueta, nuevo, antes) => {
    if (nuevo === undefined) return;
    detalle.push(fila(etiqueta, antes ? `${plata(antes)} a ${plata(nuevo)}` : plata(nuevo)));
  };
  anotar('Abres con', datos.apertura, actual?.apertura);
  anotar('Contaste', datos.conteoReal, actual?.conteoReal);

  return { cuerpo: { ...datos }, detalle, resumen: detalle.map((d) => `${d.etiqueta} ${d.valor}`).join(', ') };
}

export async function prepararCompra({ negocioId, datos, refs }) {
  const producto = refs.producto.registro;
  const cantidad = datos.cantidad;
  if (!(cantidad >= 1)) return { error: 'la cantidad tiene que ser 1 o más' };

  let costo = datos.costo;
  if (costo === undefined) {
    const guardado = await prisma.producto.findFirst({ where: { id: producto.id, negocioId }, select: { costo: true } });
    costo = Number(guardado?.costo) || 0;
    if (!(costo > 0)) return { error: `¿cuánto te costó cada ${producto.nombre}?` };
  }
  const total = redondear(costo * cantidad);
  const proveedor = refs.proveedor?.registro;

  const detalle = [
    fila('Producto', producto.nombre),
    fila('Cantidad', cantidad),
    fila('Costo por unidad', plata(costo)),
    fila('Total pagado', plata(total)),
    fila('Stock', `${producto.stock} a ${producto.stock + cantidad}`),
  ];
  if (proveedor) detalle.push(fila('Proveedor', proveedor.nombre));

  const cuerpo = { items: [{ productoId: producto.id, cantidad, costoUnitario: costo }] };
  if (proveedor) cuerpo.proveedorId = proveedor.id;
  return {
    cuerpo,
    detalle,
    resumen: `${cantidad} ${producto.nombre} a ${plata(costo)}: ${plata(total)}${proveedor ? ` (${proveedor.nombre})` : ''}`,
  };
}
