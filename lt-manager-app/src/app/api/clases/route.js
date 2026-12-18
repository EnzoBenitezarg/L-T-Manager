import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { idDelNegocio } from '@/lib/pertenencia';
import { exigirNegocio, exigirAdmin } from '@/lib/apiSegura';
import { lugaresDisponibles } from '@/lib/clases';

export function inicioDelDia(fecha) {
  const d = new Date(fecha);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function fechaDeQuery(valor) {
  const [anio, mes, dia] = String(valor).split('-').map(Number);
  if (!anio || !mes || !dia) return inicioDelDia(new Date());
  return new Date(anio, mes - 1, dia);
}

// GET /api/clases?fecha=YYYY-MM-DD — clases del día con sus anotados
export async function GET(request) {
  const ctx = await exigirNegocio();
  if (ctx instanceof Response) return ctx;
  const { negocio } = ctx;

  const url = new URL(request.url);
  const fecha = url.searchParams.get('fecha')
    ? fechaDeQuery(url.searchParams.get('fecha'))
    : inicioDelDia(new Date());

  try {
    const clases = await prisma.clase.findMany({
      where: { negocioId: negocio.id, activo: true, diaSemana: fecha.getDay() },
      orderBy: { hora: 'asc' },
      include: {
        inscripciones: {
          where: { fecha, estado: { not: 'CANCELADA' } },
          include: { cliente: { select: { id: true, nombre: true, telefono: true } } },
          orderBy: { id: 'asc' },
        },
      },
    });

    return NextResponse.json({
      fecha: fecha.toISOString().slice(0, 10),
      clases: clases.map((c) => ({
        id: c.id,
        nombre: c.nombre,
        hora: c.hora,
        duracion: c.duracion,
        cupo: c.cupo,
        lugar: c.profesionalId || null,
        inscriptos: c.inscripciones.length,
        lugares: lugaresDisponibles(c, c.inscripciones.length),
        alumnos: c.inscripciones.map((i) => i.cliente),
      })),
    });
  } catch (error) {
    console.error('clases GET', error);
    return NextResponse.json({ error: 'Error al obtener las clases' }, { status: 500 });
  }
}

// POST /api/clases — crear una clase (plantilla semanal)
export async function POST(request) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const { negocio } = ctx;

  try {
    const body = await request.json();
    const nombre = String(body.nombre || '').trim();
    const diaSemana = Number(body.diaSemana);
    const hora = String(body.hora || '').trim();
    const cupo = Number(body.cupo);

    if (!nombre) return NextResponse.json({ error: 'Ponele un nombre a la clase' }, { status: 400 });
    if (!Number.isInteger(diaSemana) || diaSemana < 0 || diaSemana > 6) {
      return NextResponse.json({ error: 'Elegí un día de la semana válido' }, { status: 400 });
    }
    if (!/^\d{2}:\d{2}$/.test(hora)) {
      return NextResponse.json({ error: 'La hora debe ser HH:MM' }, { status: 400 });
    }
    if (!Number.isInteger(cupo) || cupo < 1) {
      return NextResponse.json({ error: 'El cupo tiene que ser 1 o más' }, { status: 400 });
    }

    const profesionalId = await idDelNegocio(prisma.miembro, body.profesionalId, negocio.id);
    if (profesionalId === false) return NextResponse.json({ error: 'Ese profesional no es de este negocio' }, { status: 400 });

    const clase = await prisma.clase.create({
      data: {
        negocioId: negocio.id,
        nombre,
        diaSemana,
        hora,
        duracion: Number(body.duracion) > 0 ? Number(body.duracion) : 60,
        cupo,
        profesionalId,
      },
    });
    return NextResponse.json(clase, { status: 201 });
  } catch (error) {
    console.error('clases POST', error);
    return NextResponse.json({ error: 'Error al crear la clase' }, { status: 500 });
  }
}
