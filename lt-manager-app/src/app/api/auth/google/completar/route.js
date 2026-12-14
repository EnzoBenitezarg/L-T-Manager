import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getUsuario } from '@/lib/auth';
import { rubroModulos } from '@/lib/navegacion';
import { rubroParaAlta } from '@/lib/rubros';
import { TIPOS } from '@/lib/permisos';
import { puedeEntrarAlPanel, puedeIniciarTrial, datosAltaTrial } from '@/lib/planes';
import { VERSION_TERMINOS } from '@/lib/legalTextos';

export const dynamic = 'force-dynamic';

// POST /api/auth/google/completar
// Completa la cuenta creada con Google: elige el tipo de usuario y, si es
// NEGOCIO, crea el negocio inicial (igual que el registro normal).
export async function POST(request) {
  try {
    const usuario = await getUsuario();
    if (!usuario) {
      return NextResponse.json({ error: 'No hay sesión iniciada' }, { status: 401 });
    }
    if (!usuario.googleSub) {
      return NextResponse.json({ error: 'Esta cuenta no entró con Google' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    if (body.aceptoTerminos !== true) {
      return NextResponse.json(
        { error: 'Debés aceptar los Términos y la Política de Privacidad para continuar' },
        { status: 400 }
      );
    }
    const tipo = TIPOS[body.tipo] ? body.tipo : TIPOS.NEGOCIO;
    const negocioNombre = typeof body.negocioNombre === 'string' ? body.negocioNombre.trim() : '';
    const rubro = rubroParaAlta(body.rubro);

    const data = {
      tipo,
      aceptoTerminosVersion: VERSION_TERMINOS,
      aceptoTerminosEn: new Date(),
    };
    if (tipo === TIPOS.NEGOCIO && (!usuario.negocios || usuario.negocios.length === 0)) {
      data.negocios = {
        create: {
          nombre: negocioNombre || 'Mi negocio',
          rubro,
          modulos: JSON.stringify(rubroModulos(rubro)),
        },
      };
      // Igual que el registro normal: el negocio arranca con prueba gratis (N6).
      if (puedeIniciarTrial(usuario)) Object.assign(data, datosAltaTrial());
    }

    const actualizado = await prisma.usuario.update({
      where: { id: usuario.id },
      data,
      include: { negocios: { orderBy: { creadoEn: 'asc' } } },
    });

    return NextResponse.json({
      ok: true,
      tipo: actualizado.tipo,
      planConfirmado: puedeEntrarAlPanel(actualizado),
    });
  } catch (error) {
    console.error('google completar error', error);
    return NextResponse.json({ error: 'Error al completar la cuenta' }, { status: 500 });
  }
}