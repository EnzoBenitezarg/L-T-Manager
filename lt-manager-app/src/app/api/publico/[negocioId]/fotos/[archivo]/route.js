import { readFile } from 'node:fs/promises';
import { rutaArchivo } from '@/lib/fotosPagina';

// GET /api/publico/[negocioId]/fotos/[archivo] — sirve una foto ya convertida.
// El nombre es aleatorio y nunca cambia: se puede cachear un año.
export async function GET(request, { params }) {
  const { negocioId, archivo } = await params;
  let ruta;
  try {
    ruta = rutaArchivo(negocioId, archivo);
  } catch {
    ruta = null;
  }
  if (!ruta) return new Response('No encontrada', { status: 404 });
  try {
    const datos = await readFile(ruta);
    return new Response(datos, {
      headers: {
        'Content-Type': 'image/avif',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response('No encontrada', { status: 404 });
  }
}
