// Acceso a la página pública de reservas (Tarea 8 del plan de funciones).
//
// Un negocio es reservable si:
//   1. tiene `publico: true`, y
//   2. su plan incluye reservas online (todos los planes; el trial también).
//
// Devuelve `null` en cualquier caso que no corresponda, para que las rutas
// públicas respondan 404 sin filtrar datos de facturación al cliente final.

import prisma from '@/lib/prisma';
import { planPermiteReservas } from '@/lib/planes';

export async function negocioPublico(id) {
  const negocio = await prisma.negocio.findFirst({
    where: { id: Number(id), publico: true },
  });
  if (!negocio) return null;

  const duenio = await prisma.usuario.findUnique({
    where: { id: negocio.usuarioId },
    select: { plan: true },
  });
  if (!planPermiteReservas(duenio?.plan)) return null;

  return { ...negocio, planDuenio: duenio?.plan };
}
