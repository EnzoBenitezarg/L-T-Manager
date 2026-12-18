import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword, crearSesion } from '@/lib/auth';
import { rubroModulos } from '@/lib/navegacion';
import { rubroParaAlta } from '@/lib/rubros';
import { TIPOS } from '@/lib/permisos';
import { VERSION_TERMINOS } from '@/lib/legalTextos';
import { ipDe, claveDe, excedido, respuestaLimite } from '@/lib/rateLimit';
import { datosAltaTrial } from '@/lib/planes';
import { validarPassword } from '@/lib/password';
import { emailValido } from '@/lib/identidad';
import { enviarVerificacion } from '@/lib/verificacionEmail';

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

    // Alta de cuentas: sin tope, un bot crea miles de usuarios falsos y cada
    // uno es una fila y un bcrypt.
    const bloqueado = await excedido([{ clave: claveDe('registro:ip', ipDe(request)), limite: 5 }]);
    if (bloqueado) return respuestaLimite(bloqueado, 'Demasiados registros desde este equipo.');

    if (!emailValido(email.trim())) {
      return NextResponse.json({ error: 'Ingresá un email válido' }, { status: 400 });
    }

    const problemaPassword = validarPassword(password, { email });
    if (problemaPassword) {
      return NextResponse.json({ error: problemaPassword }, { status: 400 });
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
      // Cuenta de negocio: arranca la prueba gratis (DIAS_TRIAL) sin tarjeta (N6).
      Object.assign(data, datosAltaTrial());
      data.negocios = {
        create: {
          nombre: (negocioNombre || 'Mi negocio').trim(),
          rubro: rubroParaAlta(rubro),
          modulos: JSON.stringify(rubroModulos(rubroParaAlta(rubro))),
        },
      };
    }

    const usuario = await prisma.usuario.create({ data });

    await crearSesion(usuario.id);
    await enviarVerificacion(usuario);
    return NextResponse.json({ ok: true, tipo: tipoCuenta, planConfirmado: usuario.planConfirmado });
  } catch (error) {
    console.error('registro error', error);
    return NextResponse.json({ error: 'Error al crear la cuenta' }, { status: 500 });
  }
}
