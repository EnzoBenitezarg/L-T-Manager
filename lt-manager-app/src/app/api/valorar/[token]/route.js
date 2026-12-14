import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verificarTokenValorar } from '@/lib/tokens';

const VALORACION_MAX = 5;
const COMENTARIO_MAX = 1000;

export async function GET(request, { params }) {
  try {
    const { token } = await params;
    const datos = verificarTokenValorar(token);
    if (!datos) {
      return NextResponse.json({ error: 'Link de valoración no válido' }, { status: 400 });
    }
    const turno = await prisma.turno.findFirst({
      where: { id: datos.turnoId, negocioId: datos.negocioId, clienteId: datos.clienteId },
      include: {
        negocio: { select: { nombre: true } },
        servicio: { select: { nombre: true } },
        cliente: { select: { nombre: true } },
      },
    });
    if (!turno) {
      return NextResponse.json({ error: 'Link de valoración no válido' }, { status: 400 });
    }
    const encuesta = await prisma.encuesta.findFirst({ where: { turnoId: datos.turnoId } });
    return NextResponse.json({
      ok: true,
      negocio: turno.negocio?.nombre,
      servicio: turno.servicio?.nombre || null,
      cliente: turno.cliente?.nombre,
      valoracion: encuesta?.valoracion || null,
      comentario: encuesta?.comentario || '',
    });
  } catch (error) {
    console.error('[valorar/[token]]', error);
    return NextResponse.json({ error: 'Error al obtener la valoración' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const { token } = await params;
    const datos = verificarTokenValorar(token);
    if (!datos) {
      return NextResponse.json({ error: 'Link de valoración no válido' }, { status: 400 });
    }
    const body = await request.json();
    const valoracion = Number(body.valoracion);
    if (!Number.isInteger(valoracion) || valoracion < 1 || valoracion > VALORACION_MAX) {
      return NextResponse.json(
        { error: `La valoración debe ser un número entero entre 1 y ${VALORACION_MAX}` },
        { status: 400 }
      );
    }
    const comentario = typeof body.comentario === 'string'
      ? body.comentario.trim().slice(0, COMENTARIO_MAX)
      : '';

    const turno = await prisma.turno.findFirst({
      where: { id: datos.turnoId, negocioId: datos.negocioId, clienteId: datos.clienteId },
      select: { id: true },
    });
    if (!turno) {
      return NextResponse.json({ error: 'Link de valoración no válido' }, { status: 400 });
    }

    const existente = await prisma.encuesta.findFirst({ where: { turnoId: datos.turnoId } });
    if (existente) {
      await prisma.encuesta.update({
        where: { id: existente.id },
        data: { valoracion, comentario: comentario || null },
      });
    } else {
      await prisma.encuesta.create({
        data: {
          negocioId: datos.negocioId,
          clienteId: datos.clienteId,
          turnoId: datos.turnoId,
          valoracion,
          comentario: comentario || null,
        },
      });
    }
    return NextResponse.json({ ok: true, valoracion, comentario });
  } catch (error) {
    console.error('[valorar/[token]]', error);
    return NextResponse.json({ error: 'Error al guardar la valoración' }, { status: 500 });
  }
}