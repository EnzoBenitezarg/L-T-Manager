import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword, crearSesion } from '@/lib/auth';
import { rubroModulos } from '@/lib/navegacion';
import { TIPOS } from '@/lib/permisos';
import { VERSION_TERMINOS } from '@/lib/legalTextos';

// POST /api/auth/registro
// tipo NEGOCIO (default): crea cuenta + negocio (flujo histórico)
// tipo EMPLEADO/CLIENTE: crea solo la cuenta; el portal se define en el redirect
export async function POST(request) {
  try {
    const body = await request.json();
    const { nombre, email, password, negocioNombre, rubro, tipo, aceptoTerminos } = body;

    if (!nombre?.trim() || !email?.trim() || !password) {
      return NextResponse.json({ error: 'Faltan datos requeridos' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'La contraseña debe tener al menos 6 caracteres' }, { status: 400 });
    }
    if (aceptoTerminos !== true) {
      return NextResponse.json(
        { error: 'Debés aceptar los Términos y la Política de Privacidad para crear la cuenta' },
        { status: 400 }
      );
    }

    const tipoCuenta = TIPOS[tipo] ? tipo : TIPOS.NEGOCIO;

    const existe = await prisma.usuario.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (existe) {
      return NextResponse.json({ error: 'Ya existe una cuenta con ese email' }, { status: 400 });
    }

    const hash = await hashPassword(password);
    const data = {
      nombre: nombre.trim(),
      email: email.trim().toLowerCase(),
      password: hash,
      plan: 'STARTER',
      tipo: tipoCuenta,
      aceptoTerminosVersion: VERSION_TERMINOS,
      aceptoTerminosEn: new Date(),
    };

    if (tipoCuenta === TIPOS.NEGOCIO) {
      data.negocios = {
        create: {
          nombre: (negocioNombre || 'Mi negocio').trim(),
          rubro: rubro || 'BARBERIA',
          modulos: JSON.stringify(rubroModulos(rubro || 'BARBERIA')),
        },
      };
    }

    const usuario = await prisma.usuario.create({ data });

    await crearSesion(usuario.id);
    return NextResponse.json({ ok: true, tipo: tipoCuenta });
  } catch (error) {
    console.error('registro error', error);
    return NextResponse.json({ error: 'Error al crear la cuenta' }, { status: 500 });
  }
}
