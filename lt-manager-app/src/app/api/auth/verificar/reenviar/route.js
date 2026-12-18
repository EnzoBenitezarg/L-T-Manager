import { NextResponse } from 'next/server';
import { getUsuario } from '@/lib/auth';
import { emailVerificado } from '@/lib/identidad';
import { enviarVerificacion } from '@/lib/verificacionEmail';
import { claveDe, excedido, respuestaLimite } from '@/lib/rateLimit';

// POST /api/auth/verificar/reenviar — manda otro link al email de la sesión.
export async function POST() {
  try {
    const usuario = await getUsuario();
    if (!usuario) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    if (emailVerificado(usuario)) return NextResponse.json({ ok: true, yaVerificado: true });

    const bloqueado = await excedido([
      { clave: claveDe('verificar:cuenta', usuario.id), limite: 3 },
      { clave: claveDe('verificar:destino', usuario.email), limite: 3 },
    ]);
    if (bloqueado) return respuestaLimite(bloqueado, 'Ya te mandamos varios links. Probá en un rato.');

    const { enviado, link } = await enviarVerificacion(usuario);
    if (!enviado && !link) {
      return NextResponse.json({ error: 'No pudimos mandar el email. Probá más tarde.' }, { status: 502 });
    }
    return NextResponse.json({ ok: true, link });
  } catch (error) {
    console.error('[auth/verificar/reenviar]', error);
    return NextResponse.json({ error: 'No pudimos mandar el email' }, { status: 500 });
  }
}
