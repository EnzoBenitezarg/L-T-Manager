import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getMiembroActivo, hashPassword } from '@/lib/auth';
import { exigirNegocio, exigirAdmin } from '@/lib/apiSegura';
import { esAdminDeNegocio, ROLES, ROL_ETIQUETA } from '@/lib/permisos';
import { limiteUsuarios } from '@/lib/planes';
import { validarPassword } from '@/lib/password';
import { emailValido, emailVerificado } from '@/lib/identidad';
import { enviarVerificacion } from '@/lib/verificacionEmail';
import { puedeAgregarMiembro, textoLimiteUsuarios } from '@/lib/limites';

// GET /api/miembros — equipo (profesionales) del negocio activo
// (cualquier miembro puede listar: turnos/ventas eligen profesional)
export async function GET() {
  const ctxGuard = await exigirNegocio();
  if (ctxGuard instanceof Response) return ctxGuard;
  const { usuario, negocio } = ctxGuard;
  const miembro = await getMiembroActivo(negocio.id);
  const esAdmin = esAdminDeNegocio(usuario, negocio, miembro);
  try {
    const miembros = await prisma.miembro.findMany({
      where: { negocioId: negocio.id },
      orderBy: { activo: 'desc' },
      include: { usuario: { select: { nombre: true, email: true } } },
    });
    return NextResponse.json(
      miembros.map((m) => ({
        id: m.id,
        rol: m.rol,
        rolEtiqueta: ROL_ETIQUETA[m.rol] || m.rol,
        color: m.color,
        porcentajeComision: m.porcentajeComision,
        activo: m.activo,
        modulosPermitidos: m.modulosPermitidos,
        nombre: m.usuario.nombre,
        email: esAdmin || m.usuarioId === usuario.id ? m.usuario.email : null,
      }))
    );
  } catch (error) {
    console.error('[miembros]', error);
    return NextResponse.json({ error: 'Error al obtener el equipo' }, { status: 500 });
  }
}

// POST /api/miembros — agregar un empleado/profesional al negocio activo
export async function POST(request) {
  const ctxGuard = await exigirAdmin();
  if (ctxGuard instanceof Response) return ctxGuard;
  const { usuario, negocio } = ctxGuard;
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const nombre = String(body.nombre || '').trim();
    const rol = Object.keys(ROLES).includes(body.rol) ? body.rol : ROLES.EMPLEADO;
    const color = /^#[0-9a-fA-F]{6}$/.test(String(body.color || '')) ? body.color : '#c97b2f';
    const porcentajeComision = Math.max(0, Math.min(100, Number(body.porcentajeComision) || 0));
    const modulosPermitidos = Array.isArray(body.modulosPermitidos) ? JSON.stringify(body.modulosPermitidos) : null;

    if (rol === ROLES.DUENIO) {
      return NextResponse.json({ error: 'El rol de dueño no se puede asignar' }, { status: 400 });
    }
    if (!emailValido(email)) {
      return NextResponse.json({ error: 'Ingresá un email válido para el empleado' }, { status: 400 });
    }

    // Tope de usuarios del plan (lo define la cuenta dueña del negocio).
    const duenio = await prisma.usuario.findUnique({
      where: { id: negocio.usuarioId },
      select: { plan: true },
    });
    const limite = limiteUsuarios(duenio?.plan);
    const actuales = await prisma.miembro.count({ where: { negocioId: negocio.id } });
    if (!puedeAgregarMiembro(actuales, limite)) {
      return NextResponse.json(
        {
          error: `Tu plan incluye ${textoLimiteUsuarios(limite)}. Pasate a un plan mayor para sumar más gente.`,
          codigo: 'LIMITE_USUARIOS',
          limite: Number.isFinite(limite) ? limite : null,
          actuales,
        },
        { status: 403 }
      );
    }

    let usuarioEmpleado = await prisma.usuario.findUnique({ where: { email } });
    if (!usuarioEmpleado) {
      const problema = validarPassword(password, { email });
      if (problema) return NextResponse.json({ error: problema }, { status: 400 });
      usuarioEmpleado = await prisma.usuario.create({
        data: {
          nombre: nombre || email.split('@')[0],
          email,
          password: await hashPassword(password),
          tipo: 'EMPLEADO',
        },
      });
      await enviarVerificacion(usuarioEmpleado);
    } else if (usuarioEmpleado.tipo === 'CLIENTE') {
      return NextResponse.json(
        { error: 'Ese email se registró como cliente y no puede sumarse al equipo. Pedile que cree una cuenta de trabajador.' },
        { status: 400 }
      );
    } else if (!emailVerificado(usuarioEmpleado)) {
      // Sin verificar, la cuenta puede ser de otra persona y entraría al negocio.
      return NextResponse.json(
        { error: 'Ese email todavía no se confirmó. Pedile que entre a su cuenta y toque "Reenviar el link".' },
        { status: 400 }
      );
    }

    const yaEsMiembro = await prisma.miembro.findFirst({
      where: { usuarioId: usuarioEmpleado.id, negocioId: negocio.id },
    });
    if (yaEsMiembro) {
      return NextResponse.json({ error: 'Ese email ya es parte del equipo de este negocio' }, { status: 409 });
    }

    const creado = await prisma.miembro.create({
      data: {
        rol,
        color,
        porcentajeComision,
        modulosPermitidos,
        usuarioId: usuarioEmpleado.id,
        negocioId: negocio.id,
      },
      include: { usuario: { select: { nombre: true, email: true } } },
    });
    await prisma.auditoria.create({
      data: {
        accion: 'ALTA_MIEMBRO',
        detalle: `Se agregó a ${usuarioEmpleado.email} con rol ${rol}`,
        negocioId: negocio.id,
        usuarioId: usuario.id,
      },
    });
    return NextResponse.json(
      {
        id: creado.id,
        rol: creado.rol,
        rolEtiqueta: ROL_ETIQUETA[creado.rol],
        color: creado.color,
        porcentajeComision: creado.porcentajeComision,
        activo: creado.activo,
        nombre: creado.usuario.nombre,
        email: creado.usuario.email,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[miembros]', error);
    return NextResponse.json({ error: 'Error al agregar al equipo' }, { status: 500 });
  }
}