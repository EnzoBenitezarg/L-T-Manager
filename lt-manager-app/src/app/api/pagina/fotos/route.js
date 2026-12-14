import { NextResponse } from 'next/server';
import { exigirDuenio } from '@/lib/apiSegura';
import prisma from '@/lib/prisma';
import { MAX_FOTOS } from '@/lib/paginaNegocio';
import { maxFotosPagina } from '@/lib/planes';
import { agregarFoto, borrarFoto, ordenarFotos, leerFotos, ErrorFoto } from '@/lib/fotosPagina';

// El navegador ya achica la foto antes de mandarla; esto frena archivos absurdos.
const MAX_BYTES = 15 * 1024 * 1024;

function respuestaError(error, accion) {
  if (error instanceof ErrorFoto) return NextResponse.json({ error: error.message }, { status: 400 });
  console.error(`[pagina/fotos] ${accion}`, error);
  return NextResponse.json({ error: 'No se pudo procesar la foto. Probá de nuevo.' }, { status: 500 });
}

// POST /api/pagina/fotos — multipart con `foto` (y `texto` opcional). Solo el dueño.
export async function POST(request) {
  const ctx = await exigirDuenio();
  if (ctx instanceof Response) return ctx;
  try {
    const form = await request.formData();
    const archivo = form.get('foto');
    if (!archivo || typeof archivo === 'string') return NextResponse.json({ error: 'Elegí una foto' }, { status: 400 });
    if (archivo.size > MAX_BYTES) return NextResponse.json({ error: 'La foto pesa más de 15 MB.' }, { status: 413 });
    const duenio = await prisma.usuario.findUnique({ where: { id: ctx.negocio.usuarioId }, select: { plan: true } });
    const maximo = maxFotosPagina(duenio?.plan, MAX_FOTOS);
    const foto = await agregarFoto(ctx.negocio.id, Buffer.from(await archivo.arrayBuffer()), form.get('texto') || '', maximo);
    return NextResponse.json({ foto, fotos: await leerFotos(ctx.negocio.id) });
  } catch (error) {
    return respuestaError(error, 'subir');
  }
}

// PATCH /api/pagina/fotos — body: { orden: [ids], textos: { id: texto } }
export async function PATCH(request) {
  const ctx = await exigirDuenio();
  if (ctx instanceof Response) return ctx;
  try {
    const body = await request.json();
    const fotos = await ordenarFotos(ctx.negocio.id, body.orden, body.textos && typeof body.textos === 'object' ? body.textos : {});
    return NextResponse.json({ fotos });
  } catch (error) {
    return respuestaError(error, 'ordenar');
  }
}

// DELETE /api/pagina/fotos?id=...
export async function DELETE(request) {
  const ctx = await exigirDuenio();
  if (ctx instanceof Response) return ctx;
  try {
    const id = new URL(request.url).searchParams.get('id') || '';
    await borrarFoto(ctx.negocio.id, id);
    return NextResponse.json({ fotos: await leerFotos(ctx.negocio.id) });
  } catch (error) {
    return respuestaError(error, 'borrar');
  }
}
