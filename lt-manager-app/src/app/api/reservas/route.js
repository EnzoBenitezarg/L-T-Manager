import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirNegocio, exigirDuenio } from '@/lib/apiSegura';
import { getMiembroActivo } from '@/lib/auth';
import { esDuenioDeNegocio, puedeModulo } from '@/lib/permisos';
import { parseConfig, serializarConfig } from '@/lib/negocioConfig';
import { planPermiteReservas } from '@/lib/planes';
import { normalizarReglas, aMin } from '@/lib/disponibilidad';

const DIAS = [0, 1, 2, 3, 4, 5, 6];

async function estado(negocioId) {
  const negocio = await prisma.negocio.findUnique({
    where: { id: negocioId },
    select: { id: true, publico: true, config: true },
  });
  const [horarios, miembros] = await Promise.all([
    prisma.horario.findMany({ where: { negocioId }, orderBy: { diaSemana: 'asc' } }),
    prisma.miembro.findMany({
      where: { negocioId, activo: true },
      select: { id: true, color: true, rol: true, usuario: { select: { nombre: true } } },
      orderBy: { id: 'asc' },
    }),
  ]);
  return {
    negocioId: negocio.id,
    publico: negocio.publico,
    reglas: normalizarReglas(parseConfig(negocio.config).reservas),
    horarios,
    miembros: miembros.map((m) => ({ id: m.id, nombre: m.usuario.nombre, color: m.color, rol: m.rol })),
  };
}

// GET /api/reservas — horarios, reglas de reserva y quién atiende.
// Lo ve todo el equipo; `puedeEditar` dice si quien mira es el dueño.
export async function GET() {
  const ctx = await exigirNegocio();
  if (ctx instanceof Response) return ctx;
  try {
    const miembro = await getMiembroActivo(ctx.negocio.id);
    return NextResponse.json({
      ...(await estado(ctx.negocio.id)),
      puedeEditar: esDuenioDeNegocio(ctx.usuario, ctx.negocio, miembro),
      // El botón de Turnos solo se muestra a quien puede abrir Configuración.
      puedeVer: puedeModulo(miembro, 'configuracion'),
    });
  } catch (error) {
    console.error('[reservas]', error);
    return NextResponse.json({ error: 'No se pudieron cargar los horarios' }, { status: 500 });
  }
}

// PUT /api/reservas — solo el dueño. Guarda todo junto, en una transacción:
// body: { publico, horarios: [{ diaSemana, abierto, apertura, cierre }], reglas }
export async function PUT(request) {
  const ctx = await exigirDuenio();
  if (ctx instanceof Response) return ctx;
  const { negocio, usuario } = ctx;
  try {
    const body = await request.json();
    const horarios = Array.isArray(body.horarios) ? body.horarios : null;
    if (!horarios || horarios.length !== 7 || !DIAS.every((d) => horarios.some((h) => Number(h.diaSemana) === d))) {
      return NextResponse.json({ error: 'Faltan días en el horario' }, { status: 400 });
    }
    const nombres = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    for (const h of horarios) {
      if (!h.abierto) continue;
      const desde = aMin(h.apertura);
      const hasta = aMin(h.cierre);
      if (desde == null || hasta == null || hasta <= desde) {
        return NextResponse.json(
          { error: `Revisá el ${nombres[Number(h.diaSemana)]}: la hora de cierre tiene que ser después de la apertura.` },
          { status: 400 }
        );
      }
    }

    const reglas = normalizarReglas(body.reglas);
    // La pausa tiene que caer dentro del horario de ese día.
    for (const [dia, p] of Object.entries(reglas.pausas)) {
      const h = horarios.find((x) => Number(x.diaSemana) === Number(dia));
      if (!h?.abierto || aMin(p.desde) <= aMin(h.apertura) || aMin(p.hasta) >= aMin(h.cierre)) {
        return NextResponse.json(
          { error: `La pausa del ${nombres[Number(dia)]} tiene que quedar dentro del horario de ese día.` },
          { status: 400 }
        );
      }
    }

    const publico = Boolean(body.publico);
    if (publico && !negocio.publico) {
      const duenio = await prisma.usuario.findUnique({ where: { id: negocio.usuarioId }, select: { plan: true } });
      if (!planPermiteReservas(duenio?.plan)) {
        return NextResponse.json(
          { error: 'Las reservas online están disponibles desde el plan Pyme.', codigo: 'PLAN_RESERVAS' },
          { status: 403 }
        );
      }
    }

    const actual = await prisma.negocio.findUnique({ where: { id: negocio.id }, select: { config: true } });
    const config = parseConfig(actual?.config);

    await prisma.$transaction([
      ...horarios.map((h) => {
        const diaSemana = Number(h.diaSemana);
        const abierto = Boolean(h.abierto);
        const datos = { abierto, apertura: abierto ? h.apertura : null, cierre: abierto ? h.cierre : null };
        return prisma.horario.upsert({
          where: { negocioId_diaSemana: { negocioId: negocio.id, diaSemana } },
          update: datos,
          create: { negocioId: negocio.id, diaSemana, ...datos },
        });
      }),
      prisma.negocio.update({
        where: { id: negocio.id },
        data: { publico, config: serializarConfig({ ...config, reservas: reglas }) },
      }),
      prisma.auditoria.create({
        data: {
          negocioId: negocio.id,
          usuarioId: usuario.id,
          accion: 'CAMBIO_HORARIOS',
          detalle: `Horarios y reglas de reserva actualizados. Reservas online: ${publico ? 'activas' : 'apagadas'}.`,
        },
      }),
    ]);

    return NextResponse.json({ ...(await estado(negocio.id)), puedeEditar: true });
  } catch (error) {
    console.error('[reservas]', error);
    return NextResponse.json({ error: 'No se pudieron guardar los horarios' }, { status: 500 });
  }
}
