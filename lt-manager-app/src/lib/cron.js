import { NextResponse } from 'next/server';

// Guard de los cron de Vercel: valida `Authorization: Bearer ${CRON_SECRET}`.
// Fail-closed: si en producción no hay CRON_SECRET, el cron no corre (503).
// En local se deja pasar para poder dispararlo a mano sin configurar nada.
//
// Vive acá y no copiado en cada ruta porque un guard de seguridad repetido es un
// guard que alguien va a arreglar en un solo lado.
export function cronAutorizado(request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) {
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { error: 'CRON_SECRET no está configurado: cron deshabilitado (fail-closed).' },
        { status: 503 }
      );
    }
    return null;
  }
  const cabecera = request.headers.get('authorization') || '';
  if (cabecera !== `Bearer ${secreto}`) {
    return NextResponse.json({ error: 'Credenciales de cron inválidas' }, { status: 401 });
  }
  return null;
}
