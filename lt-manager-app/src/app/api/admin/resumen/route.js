import { NextResponse } from 'next/server';
import { getUsuario } from '@/lib/auth';
import { esAdmin, construirResumenAdmin, registrarAccesoAdmin } from '@/lib/admin';

// GET /api/admin/resumen — resumen agregado de la plataforma (solo admin).
export async function GET() {
  try {
    const usuario = await getUsuario();
    if (!usuario) return NextResponse.json({ error: 'No hay sesión' }, { status: 401 });
    if (!esAdmin(usuario)) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    await registrarAccesoAdmin(usuario);
    const resumen = await construirResumenAdmin();
    return NextResponse.json(resumen);
  } catch (error) {
    console.error('[admin/resumen]', error);
    return NextResponse.json({ error: 'Error al obtener el resumen' }, { status: 500 });
  }
}