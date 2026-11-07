const MS_DIA = 86400000;

export function edadDeudaEnDias(deuda) {
  const fecha = deuda.creadoEn ? new Date(deuda.creadoEn) : new Date();
  return Math.max(0, Math.floor((Date.now() - fecha.getTime()) / MS_DIA));
}

export function moraDeDeuda(deuda, fiados) {
  const dias = edadDeudaEnDias(deuda);
  const saldo = Number(deuda.saldo || 0);
  const diasGracia = Number(fiados?.diasGracia) || 0;
  const recargo = Number(fiados?.recargoMoraPorciento) || 0;
  const enMora = deuda.estado === 'ABIERTA' && saldo > 0 && dias > diasGracia;
  const moraImporte = enMora ? Math.round((saldo * recargo) / 100 * 100) / 100 : 0;
  return { enMora, moraImporte, diasMora: enMora ? dias - diasGracia : 0 };
}

export function topeEfectivo(cliente, fiados) {
  if (cliente.topeCredito !== null && cliente.topeCredito !== undefined) {
    return Number(cliente.topeCredito);
  }
  const porDefecto = fiados?.topeDefault;
  if (porDefecto !== null && porDefecto !== undefined) return Number(porDefecto);
  return null;
}

export async function topeDisponibleDe(prisma, cliente, negocioId, fiados) {
  const tope = topeEfectivo(cliente, fiados);
  if (tope === null) return null;
  const suma = await prisma.deuda.aggregate({
    where: { clienteId: cliente.id, negocioId, estado: 'ABIERTA' },
    _sum: { saldo: true },
  });
  const usado = Math.round((Number(suma._sum.saldo) || 0) * 100) / 100;
  return { tope: Math.round(tope * 100) / 100, usado, disponible: Math.round((tope - usado) * 100) / 100 };
}

export function formatearTope(check, montoNum) {
  if (!check) return null;
  if (check.usado + montoNum > check.tope) {
    return `El cliente ya debe $${check.usado} de un tope de $${check.tope}. Esta deuda de $${montoNum} supera el límite.`;
  }
  return null;
}