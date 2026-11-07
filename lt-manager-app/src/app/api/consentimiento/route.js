import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo, leerSesion } from '@/lib/auth';
import { ipDe, claveDe, excedido, HORA } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

// POST /api/consentimiento
// Registra el consentimiento de cookies para trazabilidad del lado del servidor.
// Best-effort: si falla o el IP se pasa del tope, no debe afectar la navegación
// del usuario (el límite solo evita que se llene la tabla de tramas).
export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const necesarias = body?.necesarias !== false;
    const analytics = body?.analytics === true;
    const version = typeof body?.version === 'string' ? body.version : 'desconocida';

    const limite = await excedido(
      [{ clave: claveDe('consentimiento:ip', ipDe(request), HORA), limite: 30 }],
      { ventanaMs: HORA }
    );
    if (limite) return NextResponse.json({ ok: true });

    const negocio = await getNegocioActivo();
    const usuarioId = await leerSesion();

    await prisma.consentimiento.create({
      data: {
        opciones: JSON.stringify({ necesarias, analytics }),
        version,
        ip: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
        userAgent: request.headers.get('user-agent') || null,
        usuarioId: usuarioId ?? null,
        negocioId: negocio?.id ?? null,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
