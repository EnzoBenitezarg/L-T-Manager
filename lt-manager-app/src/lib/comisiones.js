// Comisiones de los profesionales: lo que se les debe desde su último cierre.
// Un solo lugar para leerlas: la pantalla Números (/api/comisiones) y Milo.

import prisma from '@/lib/prisma';
import { comisionesPendientes } from '@/lib/reportes';

/** Pagos con comisión, miembros y cierres del negocio, más lo pendiente ya calculado. */
export async function comisionesDelNegocio(negocioId, { cierresMax = 50 } = {}) {
  const [pagos, miembros, cierres] = await Promise.all([
    prisma.pago.findMany({
      where: { negocioId, comision: { gt: 0 } },
      orderBy: { fecha: 'asc' },
    }),
    prisma.miembro.findMany({
      where: { negocioId },
      include: { usuario: { select: { nombre: true } } },
    }),
    prisma.cierreComision.findMany({
      where: { negocioId },
      orderBy: { creadoEn: 'desc' },
      take: cierresMax,
      include: { miembro: { include: { usuario: { select: { nombre: true } } } } },
    }),
  ]);
  return { pendientes: comisionesPendientes(pagos, miembros, cierres), cierres };
}
