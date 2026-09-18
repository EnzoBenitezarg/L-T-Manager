import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegocioActivo, leerSesion } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// POST /api/consentimiento
// Registra el consentimiento de cookies para trazabilidad del lado del servidor.
// Best-effort: si falla, no debe afectar la navegación del usuario.
export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const necesarias = body?.necesarias !== false;
    const analytics = body?.analytics === true;
    const version = typeof body?.version === 'string' ? body.version : 'desconocida';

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
