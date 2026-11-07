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

function serializar(form) {
  return {
    ...form,
    preguntas: (form.preguntas || []).map((p) => ({
      ...p,
      opciones: p.opciones ? JSON.parse(p.opciones) : null,
    })),
  };
}

// PUT /api/formularios/[id] — actualizar formulario + preguntas (reemplazo total)
// PATCH /api/formularios/[id] — { activo } para activar/desactivar
export async function PUT(request, { params }) {
  const ctxGuard = await exigirModulo('configuracion');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const { id } = await params;
    const body = await request.json();
    const form = await prisma.formulario.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
    });
    if (!form) return NextResponse.json({ error: 'Formulario no encontrado' }, { status: 404 });

    const nombre = String(body.nombre ?? form.nombre).trim();
    if (!nombre) return NextResponse.json({ error: 'Falta el nombre del formulario' }, { status: 400 });

    const preguntas = body.preguntas ? sanitizarPreguntas(body.preguntas) : null;
    const activo = body.activo !== undefined ? body.activo : form.activo;
    if (preguntas !== null && preguntas.length === 0) {
      return NextResponse.json({ error: 'Agregá al menos una pregunta' }, { status: 400 });
    }

    const actualizado = await prisma.$transaction(async (tx) => {
      if (activo) {
        await tx.formulario.updateMany({ where: { negocioId: negocio.id, activo: true }, data: { activo: false } });
      }
      if (preguntas !== null) {
        await tx.pregunta.deleteMany({ where: { formularioId: form.id } });
      }
      return tx.formulario.update({
        where: { id: form.id },
        data: {
          nombre,
          activo,
          ...(preguntas !== null ? { preguntas: { create: preguntas } } : {}),
        },
        include: { preguntas: { orderBy: { id: 'asc' } } },
      });
    });
    return NextResponse.json(serializar(actualizado));
  } catch (error) {
    console.error('api/formularios/[id] PUT error', error);
    return NextResponse.json({ error: 'Error al actualizar el formulario' }, { status: 500 });
  }
}

// PATCH /api/formularios/[id] — activar/desactivar
export async function PATCH(request, { params }) {
  const ctxGuard = await exigirModulo('configuracion');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const { id } = await params;
    const body = await request.json();
    const form = await prisma.formulario.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
    });
    if (!form) return NextResponse.json({ error: 'Formulario no encontrado' }, { status: 404 });

    const activo = Boolean(body.activo);
    const actualizado = await prisma.$transaction(async (tx) => {
      if (activo) {
        await tx.formulario.updateMany({ where: { negocioId: negocio.id, activo: true }, data: { activo: false } });
      }
      return tx.formulario.update({
        where: { id: form.id },
        data: { activo },
        include: { preguntas: { orderBy: { id: 'asc' } } },
      });
    });
    return NextResponse.json(serializar(actualizado));
  } catch (error) {
    console.error('api/formularios/[id] PATCH error', error);
    return NextResponse.json({ error: 'Error al actualizar el formulario' }, { status: 500 });
  }
}

// DELETE /api/formularios/[id]
export async function DELETE(request, { params }) {
  const ctxGuard = await exigirModulo('configuracion');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const { id } = await params;
    const form = await prisma.formulario.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
    });
    if (!form) return NextResponse.json({ error: 'Formulario no encontrado' }, { status: 404 });
    await prisma.formulario.delete({ where: { id: form.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('api/formularios/[id] DELETE error', error);
    return NextResponse.json({ error: 'Error al eliminar el formulario' }, { status: 500 });
  }
}