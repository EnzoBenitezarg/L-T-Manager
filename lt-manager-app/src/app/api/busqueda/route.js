import { exigirNegocio } from '@/lib/apiSegura';
import { getMiembroActivo } from '@/lib/auth';
import { puedeModulo } from '@/lib/permisos';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET(req) {
  const ctxGuard = await exigirNegocio();
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim();

  if (q.length < 2) {
    return NextResponse.json({
      clientes: [],
      turnos: [],
      servicios: [],
      productos: [],
    });
  }

  // Cada quien encuentra solo lo de los módulos que puede abrir.
  const miembro = await getMiembroActivo(negocio.id);
  const ve = (modulo) => puedeModulo(miembro, modulo);
  // Postgres distingue mayúsculas: sin esto "juan" no encuentra a "Juan".
  const texto = { contains: q, mode: 'insensitive' };

  try {
    const [clientes, turnos, servicios, productos] = await Promise.all([
      ve('clientes') && prisma.cliente.findMany({
        where: {
          negocioId: negocio.id,
          OR: [
            { nombre: texto },
            { telefono: { contains: q } },
            { email: texto },
            { dni: { contains: q } },
          ],
        },
        select: {
          id: true,
          nombre: true,
          telefono: true,
          email: true,
          dni: true,
        },
        take: 6,
      }),

      ve('turnos') && prisma.turno.findMany({
        where: {
          negocioId: negocio.id,
          OR: [
            { cliente: { nombre: texto } },
            { servicio: { nombre: texto } },
          ],
        },
        select: {
          id: true,
          fecha: true,
          estado: true,
          cliente: { select: { id: true, nombre: true } },
          servicio: { select: { id: true, nombre: true } },
        },
        orderBy: { fecha: 'desc' },
        take: 6,
      }),

      ve('servicios') && prisma.servicio.findMany({
        where: {
          negocioId: negocio.id,
          nombre: texto,
        },
        select: {
          id: true,
          nombre: true,
          precio: true,
          duracion: true,
        },
        take: 6,
      }),

      ve('productos') && prisma.producto.findMany({
        where: {
          negocioId: negocio.id,
          nombre: texto,
        },
        select: {
          id: true,
          nombre: true,
          precio: true,
          stock: true,
        },
        take: 6,
      }),
    ]);

    // Para ofrecer "Cobrar su turno" al lado del nombre: el último sin cobrar hasta hoy.
    const finDeHoy = new Date();
    finDeHoy.setHours(23, 59, 59, 999);
    const porCobrar = clientes?.length && ve('cobros')
      ? await prisma.turno.findFirst({
          where: { negocioId: negocio.id, clienteId: clientes[0].id, estado: 'PENDIENTE', pago: { is: null }, fecha: { lte: finDeHoy } },
          select: {
            id: true, fecha: true, senia: true,
            cliente: { select: { id: true, nombre: true, puntos: true } },
            servicio: { select: { id: true, nombre: true, precio: true } },
          },
          orderBy: { fecha: 'desc' },
        })
      : null;

    return NextResponse.json({
      porCobrar,
      clientes: clientes || [],
      turnos: turnos || [],
      servicios: servicios || [],
      productos: productos || [],
    });
  } catch (error) {
    console.error('Error en búsqueda global:', error);
    return NextResponse.json(
      { error: 'Error al buscar' },
      { status: 500 }
    );
  }
}
