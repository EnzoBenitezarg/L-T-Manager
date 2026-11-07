import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getUsuario } from '@/lib/auth';

// PATCH /api/cuenta/perfil — el cliente edita su nombre y email
export async function PATCH(request) {
  const usuario = await getUsuario();
  if (!usuario) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  if (usuario.tipo !== 'CLIENTE') {
    return NextResponse.json({ error: 'Solo disponible para cuentas de cliente' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const data = {};

    if (body.nombre != null) {
      const nombre = String(body.nombre).trim();
      if (!nombre) return NextResponse.json({ error: 'El nombre no puede quedar vacío' }, { status: 400 });
      if (nombre.length > 120) {
        return NextResponse.json({ error: 'El nombre es demasiado largo' }, { status: 400 });
      }
      data.nombre = nombre;
    }

    if (body.email != null) {
      const email = String(body.email).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json({ error: 'Ingresá un email válido' }, { status: 400 });
      }
      const existe = await prisma.usuario.findUnique({ where: { email } });
      if (existe && existe.id !== usuario.id) {
        return NextResponse.json({ error: 'Ese email ya está en uso' }, { status: 409 });
      }
      data.email = email;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: 'No hay cambios para guardar' }, { status: 400 });
    }

    const actualizado = await prisma.usuario.update({
      where: { id: usuario.id },
      data,
      select: { nombre: true, email: true },
    });
    return NextResponse.json(actualizado);
  } catch (error) {
    console.error('cuenta/perfil PATCH', error);
    return NextResponse.json({ error: 'Error al guardar tus datos' }, { status: 500 });
  }
}
