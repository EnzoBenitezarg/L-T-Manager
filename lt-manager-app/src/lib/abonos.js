// Pagos de fiado. Una sola forma de registrarlos, para la pantalla de Cobros y para Milo.

import { redondear } from './ingresos';

/** Reparte un pago entre varias deudas, en el orden recibido. Puro. */
export function repartirAbono(deudas, monto) {
  const partes = [];
  let falta = monto;
  for (const deuda of deudas) {
    if (!(falta > 0)) break;
    const parte = Math.min(falta, Number(deuda.saldo) || 0);
    if (parte > 0) partes.push({ deuda, monto: parte });
    falta = redondear(falta - parte);
  }
  return partes;
}

/** Registra un pago de una deuda. Va siempre dentro de una transacción. */
export async function abonar(tx, { deuda, monto, metodo }) {
  const saldo = Math.max(0, redondear(Number(deuda.saldo || 0) - monto));
  const pagada = saldo === 0;

  // Solo si el saldo sigue igual: dos pagos a la vez no pueden pisarse.
  const { count } = await tx.deuda.updateMany({
    where: { id: deuda.id, negocioId: deuda.negocioId, estado: 'ABIERTA', saldo: deuda.saldo },
    data: { saldo, estado: pagada ? 'PAGADA' : 'ABIERTA' },
  });
  if (count === 0) throw new Error('DEUDA_CAMBIO');

  await tx.deudaAbono.create({
    data: { deudaId: deuda.id, negocioId: deuda.negocioId, monto, metodo: metodo || 'EFECTIVO' },
  });

  // Si no, el turno seguiría figurando sin pagar y se podría cobrar dos veces.
  if (pagada && deuda.turnoId) {
    await tx.turno.updateMany({
      where: { id: deuda.turnoId, negocioId: deuda.negocioId, estado: 'FALTA_PAGAR' },
      data: { estado: 'COMPLETADO' },
    });
  }
}
