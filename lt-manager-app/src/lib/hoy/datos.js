// Lee de la base lo que necesita la pantalla Hoy. Solo lectura, filtrado por negocio.

import prisma from '@/lib/prisma';
import { armarPropuestas } from './propuestas';

// Un turno recién terminado puede estar cobrándose: se espera un rato antes de avisar.
const MARGEN_MIN = 15;
// Se miran los turnos de hoy y de los dos días anteriores; lo más viejo está en Cobros.
const DIAS_ATRAS = 2;

export async function propuestasDelDia(negocio, { verPlata = true, ahora = new Date() } = {}) {
  const desde = new Date(ahora);
  desde.setDate(desde.getDate() - DIAS_ATRAS);
  desde.setHours(0, 0, 0, 0);
  const hasta = new Date(ahora.getTime() - MARGEN_MIN * 60000);

  const [sinCobrar, deudas, productos] = await Promise.all([
    prisma.turno.findMany({
      where: { negocioId: negocio.id, estado: 'PENDIENTE', pago: { is: null }, fecha: { gte: desde, lte: hasta } },
      select: {
        id: true,
        fecha: true,
        senia: true,
        cliente: { select: { id: true, nombre: true, telefono: true, puntos: true } },
        servicio: { select: { id: true, nombre: true, precio: true } },
      },
      orderBy: { fecha: 'desc' },
      take: 20,
    }),
    verPlata
      ? prisma.deuda.findMany({
          where: { negocioId: negocio.id, estado: 'ABIERTA' },
          select: { saldo: true, creadoEn: true, cliente: { select: { id: true, nombre: true, telefono: true } } },
          take: 300,
        })
      : [],
    prisma.producto.findMany({
      where: { negocioId: negocio.id },
      select: { nombre: true, stock: true, stockMinimo: true },
    }),
  ]);

  return armarPropuestas({ sinCobrar, deudas, productos, negocio: negocio.nombre }, { ahora, verPlata });
}
