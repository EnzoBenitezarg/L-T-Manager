import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirNegocio } from '@/lib/apiSegura';
import { puedeInscribir, MOTIVO_INSCRIPCION } from '@/lib/clases';

function fechaNormalizada(valor) {
  if (!valor) {
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  }
  const [anio, mes, dia] = String(valor).split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}

// POST /api/clases/[id]/inscripciones — anotar un socio en una fecha
export async function POST(request, { params }) {
  const ctx = await exigirNegocio();
  if (ctx instanceof Response) return ctx;
  const { negocio } = ctx;

  try {
    const { id } = await params;
    const body = await request.json();
    const clienteId = Number(body.clienteId);
    if (!clienteId) return NextResponse.json({ error: 'Elegí un socio' }, { status: 400 });
    const fecha = fechaNormalizada(body.fecha);

    const resultado = await prisma.$transaction(async (tx) => {
      const clase = await tx.clase.findFirst({
        where: { id: Number(id), negocioId: negocio.id },
      });
      if (!clase) return { status: 404, error: 'Clase no encontrada' };

      const cliente = await tx.cliente.findFirst({
        where: { id: clienteId, negocioId: negocio.id },
        select: { id: true, nombre: true },
      });
      if (!cliente) return { status: 404, error: 'Socio no encontrado' };

      const clave = { claseId_clienteId_fecha: { claseId: clase.id, clienteId, fecha } };
      const existente = await tx.inscripcionClase.findUnique({ where: clave });
      const inscriptos = await tx.inscripcionClase.count({
        where: { claseId: clase.id, fecha, estado: { not: 'CANCELADA' } },
      });

      const permiso = puedeInscribir(clase, inscriptos, Boolean(existente && existente.estado !== 'CANCELADA'));
      if (!permiso.ok) {
        return { status: 409, error: MOTIVO_INSCRIPCION[permiso.motivo] || 'No se puede anotar' };
      }

      if (existente) {
        const reactivada = await tx.inscripcionClase.update({
          where: { id: existente.id },
          data: { estado: 'RESERVADA' },
        });
        return { status: 200, inscripcion: reactivada };
      }

      const creada = await tx.inscripcionClase.create({
        data: { claseId: clase.id, clienteId, fecha, estado: 'RESERVADA' },
      });
      return { status: 201, inscripcion: creada };
    });

    if (resultado.error) {
      return NextResponse.json({ error: resultado.error }, { status: resultado.status });
    }
    return NextResponse.json(resultado.inscripcion, { status: resultado.status });
  } catch (error) {
    console.error('inscripciones POST', error);
    return NextResponse.json({ error: 'Error al anotar al socio' }, { status: 500 });
  }
}

// DELETE /api/clases/[id]/inscripciones — dar de baja a un socio
export async function DELETE(request, { params }) {
  const ctx = await exigirNegocio();
  if (ctx instanceof Response) return ctx;
  const { negocio } = ctx;

  try {
    const { id } = await params;
    const body = await request.json();
    const clienteId = Number(body.clienteId);
    if (!clienteId) return NextResponse.json({ error: 'Falta el socio' }, { status: 400 });
    const fecha = fechaNormalizada(body.fecha);

    const clase = await prisma.clase.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
      select: { id: true },
    });
    if (!clase) return NextResponse.json({ error: 'Clase no encontrada' }, { status: 404 });

    const borradas = await prisma.inscripcionClase.deleteMany({
      where: { claseId: clase.id, clienteId, fecha },
    });
    return NextResponse.json({ ok: true, borradas: borradas.count });
  } catch (error) {
    console.error('inscripciones DELETE', error);
    return NextResponse.json({ error: 'Error al dar de baja al socio' }, { status: 500 });
  }
}
