import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

const TIPOS_VALIDOS = ['TEXTO', 'SELECT', 'SI_NO'];

function sanitizarPreguntas(lista) {
  const preguntas = [];
  for (const raw of Array.isArray(lista) ? lista : []) {
    const texto = String(raw?.texto || '').trim();
    const tipo = TIPOS_VALIDOS.includes(raw?.tipo) ? raw.tipo : 'TEXTO';
    if (!texto) continue;
    preguntas.push({
      tipo,
      texto,
      obligatoria: raw?.obligatoria !== false,
      opciones:
        tipo === 'SELECT'
          ? JSON.stringify(
              String(raw?.opciones || '')
                .split(',')
                .map((o) => o.trim())
                .filter(Boolean)
            )
          : null,
    });
  }
  return preguntas;
}

// GET /api/formularios — formularios del negocio (con preguntas)
export async function GET() {
  const ctxGuard = await exigirModulo('configuracion');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const formularios = await prisma.formulario.findMany({
      where: { negocioId: negocio.id },
      orderBy: { id: 'asc' },
      include: { preguntas: { orderBy: { id: 'asc' } } },
    });
    return NextResponse.json(formularios.map((f) => ({
      ...f,
      preguntas: f.preguntas.map((p) => ({
        ...p,
        opciones: p.opciones ? JSON.parse(p.opciones) : null,
      })),
    })));
  } catch (error) {
    console.error('api/formularios GET error', error);
    return NextResponse.json({ error: 'Error al obtener formularios' }, { status: 500 });
  }
}

// POST /api/formularios — crear formulario (activo único por negocio)
// body: { nombre, activo, preguntas: [{ tipo, texto, opciones, obligatoria }] }
export async function POST(request) {
  const ctxGuard = await exigirModulo('configuracion');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const body = await request.json();
    const nombre = String(body.nombre || '').trim();
    const preguntas = sanitizarPreguntas(body.preguntas);
    if (!nombre) return NextResponse.json({ error: 'Falta el nombre del formulario' }, { status: 400 });
    if (preguntas.length === 0) return NextResponse.json({ error: 'Agregá al menos una pregunta' }, { status: 400 });

    const activo = body.activo !== false;
    const form = await prisma.$transaction(async (tx) => {
      if (activo) {
        await tx.formulario.updateMany({ where: { negocioId: negocio.id, activo: true }, data: { activo: false } });
      }
      return tx.formulario.create({
        data: { negocioId: negocio.id, nombre, activo, preguntas: { create: preguntas } },
        include: { preguntas: { orderBy: { id: 'asc' } } },
      });
    });
    return NextResponse.json(form, { status: 201 });
  } catch (error) {
    console.error('api/formularios POST error', error);
    return NextResponse.json({ error: 'Error al crear el formulario' }, { status: 500 });
  }
}