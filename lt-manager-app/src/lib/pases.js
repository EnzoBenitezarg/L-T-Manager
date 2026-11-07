// Pases de sesiones (lógica de saldo y vigencia)

// Un pase es usable si: está activo, le quedan sesiones y no venció.
export function paseVigente(pase, ahora) {
  if (!pase?.activo) return false;
  if (saldoPase(pase) <= 0) return false;
  if (pase.vigenciaDias) {
    const fin = new Date(new Date(pase.creadoEn).getTime() + Number(pase.vigenciaDias) * 86400000);
    if (fin < (ahora || new Date())) return false;
  }
  return true;
}

export function saldoPase(pase) {
  return Math.max(0, Number(pase.cantidadTotal) - Number(pase.cantidadUsada));
}

// Fecha de vencimiento del pase (null = sin vencimiento)
export function venceEl(pase) {
  if (!pase?.vigenciaDias) return null;
  return new Date(new Date(pase.creadoEn).getTime() + Number(pase.vigenciaDias) * 86400000);
}

// Busca el pase usable más viejo del cliente para el servicio dado.
export async function buscarPaseUsable(prisma, { negocioId, clienteId, servicioId }) {
  if (!clienteId || !servicioId) return null;
  const pases = await prisma.pase.findMany({
    where: { negocioId, clienteId, activo: true, servicioId },
    orderBy: { creadoEn: 'asc' },
  });
  return pases.find((p) => paseVigente(p)) || null;
}