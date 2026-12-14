import { NextResponse } from 'next/server';
import { exigirModulo } from '@/lib/apiSegura';
import { esAdminDeNegocio } from '@/lib/permisos';
import { propuestasDelDia } from '@/lib/hoy/datos';

export const dynamic = 'force-dynamic';

// GET /api/hoy -> { propuestas }: hasta 3 cosas para resolver hoy, sin IA.
export async function GET() {
  const ctx = await exigirModulo('dashboard');
  if (ctx instanceof Response) return ctx;
  const { usuario, negocio, miembro } = ctx;
  try {
    const verPlata = esAdminDeNegocio(usuario, negocio, miembro);
    const propuestas = await propuestasDelDia(negocio, { verPlata });
    return NextResponse.json({ propuestas });
  } catch (error) {
    console.error('[hoy]', error);
    return NextResponse.json({ error: 'No pude armar las propuestas de hoy' }, { status: 500 });
  }
}
