import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getUsuario, verifyPassword, cerrarSesion } from '@/lib/auth';
import { eliminarCuentaUsuario } from '@/lib/eliminarCuenta';

export const dynamic = 'force-dynamic';

// DELETE /api/cuenta/eliminar
// Baja de cuenta con supresión real de datos (Ley 25.326, Ley 24.240 y RGPD).
// Requiere confirmar identidad: contraseña, o "ELIMINAR" si entró solo con Google.
export async function DELETE(request) {
  const usuario = await getUsuario();
  if (!usuario) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));

  if (usuario.password) {
    if (!body.password) {
      return NextResponse.json({ error: 'Ingresá tu contraseña para confirmar' }, { status: 400 });
    }
    const ok = await verifyPassword(body.password, usuario.password);
    if (!ok) {
      return NextResponse.json({ error: 'La contraseña no coincide' }, { status: 400 });
    }
  } else if (body.confirmar !== 'ELIMINAR') {
    return NextResponse.json(
      { error: 'Escribí ELIMINAR para confirmar la baja' },
      { status: 400 }
    );
  }

  try {
    const cantidad = await eliminarCuentaUsuario(prisma, usuario.id);
    await cerrarSesion();
    // Log interno sin datos personales.
    console.log(`[cuenta] baja completada usuario=${usuario.id} negocios=${cantidad}`);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('eliminar cuenta error', error);
    return NextResponse.json({ error: 'No se pudo eliminar la cuenta' }, { status: 500 });
  }
}
