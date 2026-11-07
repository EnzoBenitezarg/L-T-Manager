import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirNegocio } from '@/lib/apiSegura';

const TIPOS_VALIDOS = new Set(['PROBLEMA', 'IDEA', 'AYUDA']);
const MAX_MENSAJE = 1000;
const MAX_RUTA = 200;

// POST /api/feedback — guarda un mensaje al creador desde el panel.
// El negocioId/usuarioId salen de la sesión, NUNCA del body.
export async function POST(request) {
  const ctxGuard = await exigirNegocio();
  if (ctxGuard instanceof Response) return ctxGuard;
  const { usuario, negocio } = ctxGuard;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'El cuerpo de la solicitud no es válido' }, { status: 400 });
  }

  const tipo = String(body.tipo || '').trim().toUpperCase();
  const mensaje = String(body.mensaje || '').trim();
  const ruta = body.ruta !== undefined && body.ruta !== null
    ? String(body.ruta).trim()
    : '';

  if (!TIPOS_VALIDOS.has(tipo)) {
    return NextResponse.json({ error: 'La categoría no es válida' }, { status: 400 });
  }
  if (mensaje.length < 1 || mensaje.length > MAX_MENSAJE) {
    return NextResponse.json(
      { error: `El mensaje debe tener entre 1 y ${MAX_MENSAJE} caracteres` },
      { status: 400 }
    );
  }
  if (ruta.length > MAX_RUTA) {
    return NextResponse.json({ error: 'La pantalla es demasiado larga' }, { status: 400 });
  }

  try {
    await prisma.feedback.create({
      data: {
        tipo,
        mensaje,
        ruta: ruta || null,
        negocioId: negocio.id,
        usuarioId: usuario.id,
      },
    });
    await prisma.auditoria.create({
      data: {
        accion: 'FEEDBACK_ENVIADO',
        detalle: `${tipo}: ${mensaje.slice(0, 80)}${mensaje.length > 80 ? '…' : ''}`,
        negocioId: negocio.id,
        usuarioId: usuario.id,
      },
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error('Error al guardar el feedback:', error);
    return NextResponse.json(
      { error: 'No se pudo guardar el mensaje. Intentá de nuevo.' },
      { status: 500 }
    );
  }
}