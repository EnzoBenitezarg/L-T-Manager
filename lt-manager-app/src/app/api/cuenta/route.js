import { NextResponse } from 'next/server';
import { getUsuario } from '@/lib/auth';
import { planVencido } from '@/lib/planes';

export const dynamic = 'force-dynamic';

// GET /api/cuenta — datos de la cuenta y estado del plan
export async function GET() {
  const usuario = await getUsuario();
  if (!usuario) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  return NextResponse.json({
    nombre: usuario.nombre,
    email: usuario.email,
    tipo: usuario.tipo,
    plan: usuario.plan,
    planPendiente: usuario.planPendiente || null,
    planVence: usuario.planVence || null,
    planCanceladoEn: usuario.planCanceladoEn || null,
    planVencido: planVencido(usuario),
    tienePassword: Boolean(usuario.password),
  });
}
