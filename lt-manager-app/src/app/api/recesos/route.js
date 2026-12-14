import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo, getUsuario, getMiembroActivo } from '@/lib/auth';
import { esAdminDeNegocio } from '@/lib/permisos';
import { toDateString } from '@/lib/fecha';

const ACTIVOS = { notIn: ['CANCELADO', 'NO_SHOW'] };

function esFechaISO(v) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
}

function contarTurnosAfectados(negocioId, profesionalId, desde, hasta) {
  return prisma.turno.count({
    where: {
      negocioId,
      profesionalId,
      estado: ACTIVOS,
      fecha: { gte: desde, lte: hasta },
    },
  });
}

// GET /api/recesos — días libres del negocio activo, con profesional y turnos afectados
export async function GET() {
  const ctxGuard = await exigirModulo('turnos');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const recesos = await prisma.receso.findMany({
      where: { negocioId: negocio.id },
      orderBy: { fechaInicio: 'desc' },
      include: { profesional: { select: { color: true, usuario: { select: { nombre: true } } } } },
    });
    const resultado = [];
    for (const r of recesos) {
      const turnosAfectados = await contarTurnosAfectados(negocio.id, r.profesionalId, r.fechaInicio, r.fechaFin);
      resultado.push({
        id: r.id,
        fechaInicio: toDateString(r.fechaInicio),
        fechaFin: toDateString(r.fechaFin),
        motivo: r.motivo,
        profesionalId: r.profesionalId,
        profesionalNombre: r.profesional?.usuario?.nombre || null,
        profesionalColor: r.profesional?.color || null,
        turnosAfectados,
      });
    }
    return NextResponse.json(resultado);
  } catch (error) {
    console.error('[recesos]', error);
    return NextResponse.json({ error: 'Error al obtener los días libres' }, { status: 500 });
  }
}

// POST /api/recesos — crear días libres para un profesional
export async function POST(request) {
  const [usuario, negocio] = await Promise.all([getUsuario(), getNegocioActivo()]);
  if (!usuario || !negocio) return NextResponse.json({ error: 'No hay negocio activo' }, { status: 401 });
  const miembro = await getMiembroActivo(negocio.id);
  if (!esAdminDeNegocio(usuario, negocio, miembro)) {
    return NextResponse.json({ error: 'Solo el dueño o un encargado puede administrar días libres' }, { status: 403 });
  }
  try {
    const body = await request.json();
    const profesionalId = Number(body.profesionalId);
    const fechaInicio = String(body.fechaInicio || '').trim();
    const fechaFin = String(body.fechaFin || '').trim();
    const motivo = String(body.motivo || '').trim() || null;

    if (!Number.isInteger(profesionalId)) {
      return NextResponse.json({ error: 'Falta el profesional' }, { status: 400 });
    }
    if (!esFechaISO(fechaInicio) || !esFechaISO(fechaFin)) {
      return NextResponse.json({ error: 'Fechas inválidas' }, { status: 400 });
    }
    const profesional = await prisma.miembro.findFirst({
      where: { id: profesionalId, negocioId: negocio.id },
      select: { id: true },
    });
    if (!profesional) {
      return NextResponse.json({ error: 'El profesional no pertenece a este negocio' }, { status: 400 });
    }

    const ini = new Date(`${fechaInicio}T00:00:00`);
    const fin = new Date(`${fechaFin}T23:59:59.999`);
    if (Number.isNaN(ini.getTime()) || Number.isNaN(fin.getTime())) {
      return NextResponse.json({ error: 'Fechas inválidas' }, { status: 400 });
    }
    if (fin < ini) {
      return NextResponse.json({ error: 'La fecha de fin no puede ser anterior a la de inicio' }, { status: 400 });
    }

    const receso = await prisma.receso.create({
      data: { fechaInicio: ini, fechaFin: fin, motivo, profesionalId, negocioId: negocio.id },
    });
    const turnosAfectados = await contarTurnosAfectados(negocio.id, profesionalId, ini, fin);
    return NextResponse.json(
      {
        id: receso.id,
        fechaInicio: toDateString(ini),
        fechaFin: toDateString(fin),
        motivo,
        profesionalId,
        turnosAfectados,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[recesos]', error);
    return NextResponse.json({ error: 'Error al crear los días libres' }, { status: 500 });
  }
}