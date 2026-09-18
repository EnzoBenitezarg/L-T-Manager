import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo } from '@/lib/auth';

export async function GET(req) {
  const negocio = await getNegocioActivo();
  if (!negocio) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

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

  try {
    const [clientes, turnos, servicios, productos] = await Promise.all([
      prisma.cliente.findMany({
        where: {
          negocioId: negocio.id,
          OR: [
            { nombre: { contains: q } },
            { telefono: { contains: q } },
            { email: { contains: q } },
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

      prisma.turno.findMany({
        where: {
          negocioId: negocio.id,
          OR: [
            { cliente: { nombre: { contains: q } } },
            { servicio: { nombre: { contains: q } } },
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

      prisma.servicio.findMany({
        where: {
          negocioId: negocio.id,
          nombre: { contains: q },
        },
        select: {
          id: true,
          nombre: true,
          precio: true,
          duracion: true,
        },
        take: 6,
      }),

      prisma.producto.findMany({
        where: {
          negocioId: negocio.id,
          nombre: { contains: q },
        },
        select: {
          id: true,
          nombre: true,
          precioVenta: true,
          stock: true,
        },
        take: 6,
      }),
    ]);

    return NextResponse.json({
      clientes,
      turnos,
      servicios,
      productos,
    });
  } catch (error) {
    console.error('Error en búsqueda global:', error);
    return NextResponse.json(
      { error: 'Error al buscar' },
      { status: 500 }
    );
  }
}
