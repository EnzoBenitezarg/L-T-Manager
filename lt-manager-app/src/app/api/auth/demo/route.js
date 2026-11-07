import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { crearSesion } from '@/lib/auth';
import { puedeEntrarAlPanel } from '@/lib/planes';
import { ipDe, claveDe, excedido, respuestaLimite } from '@/lib/rateLimit';
import { demoHabilitada, emailDemo } from '@/lib/demo';

// POST /api/auth/demo
// Entra a la cuenta de demostración sin exponer credenciales en el bundle.
// Si el entorno no la habilita, responde 404 y no revela que existe.
export async function POST(request) {
  if (!demoHabilitada()) {
    return NextResponse.json({ error: 'No encontrado' }, { status: 404 });
  }

  const tope = await excedido([{ clave: claveDe('demo:ip', ipDe(request)), limite: 15 }]);
  if (tope) return respuestaLimite(tope);

  const usuario = await prisma.usuario.findUnique({ where: { email: emailDemo() } });
  if (!usuario) {
    return NextResponse.json({ error: 'La demo no está disponible' }, { status: 404 });
  }

  await crearSesion(usuario.id);

  return NextResponse.json({
    ok: true,
    tipo: usuario.tipo,
    planConfirmado: puedeEntrarAlPanel(usuario),
  });
}
