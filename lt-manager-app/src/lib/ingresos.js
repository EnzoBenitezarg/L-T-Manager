// Fuente única de "cuánta plata entró" por un cobro o una venta. Puro: sin Prisma.
//
// Convención: en un pago, `monto` es el precio de lista y `descuento` la rebaja.
// En un ítem de venta, `descuento` es un porcentaje de 0 a 100.

// Filtro de Prisma: una venta anulada nunca cuenta como ingreso.
export const VENTA_VALIDA = { anulado: false };

export function redondear(n) {
  return Math.round(n * 100) / 100;
}

// Lo cobrado por el servicio, sin la propina.
export function netoPago(pago) {
  return Math.max(0, (Number(pago?.monto) || 0) - (Number(pago?.descuento) || 0));
}

// Todo lo que entró por un cobro, propina incluida.
export function totalPago(pago) {
  return netoPago(pago) + (Number(pago?.propina) || 0);
}

export function factorDescuento(item) {
  const d = Number(item?.descuento) || 0;
  return 1 - Math.min(100, Math.max(0, d)) / 100;
}

export function totalItem(item) {
  return (Number(item?.cantidad) || 0) * (Number(item?.precio) || 0) * factorDescuento(item);
}

export function totalVenta(venta) {
  return (venta?.items || []).reduce((acc, it) => acc + totalItem(it), 0);
}

// Billetes que tiene que haber en el cajón: con qué se abrió, más lo cobrado en
// efectivo, menos los gastos. Lo que entró por tarjeta o transferencia no está ahí.
export function efectivoEnCajon({ apertura = 0, pagos = [], ventas = [], abonos = [], gastos = [] }) {
  const billetes = (x, monto) => {
    if (x.metodo === 'MIXTO') {
      // Pagó una parte de cada forma: cuenta solo lo que dio en efectivo.
      let partes = [];
      try { partes = JSON.parse(x.desglose || '[]'); } catch { /* sin detalle */ }
      return partes.reduce((acc, p) => acc + (p.metodo === 'EFECTIVO' ? Number(p.monto) || 0 : 0), 0);
    }
    return (x.metodo || 'EFECTIVO') === 'EFECTIVO' ? monto(x) : 0;
  };
  const enEfectivo = (lista, monto) => lista.reduce((acc, x) => acc + billetes(x, monto), 0);
  return redondear(
    (Number(apertura) || 0) +
      enEfectivo(pagos, totalPago) +
      enEfectivo(ventas, totalVenta) +
      enEfectivo(abonos, (a) => Number(a.monto) || 0) -
      gastos.reduce((acc, g) => acc + (Number(g.monto) || 0), 0)
  );
}
