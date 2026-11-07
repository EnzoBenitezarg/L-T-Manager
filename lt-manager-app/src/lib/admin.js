// Panel de administración de la plataforma (fuera del multi-tenant).
// Uso exclusivo de la cuenta creadora: ver crecimiento, actividad,
// suscripciones y feedback. SOLO responde agregados (counts/sumas);
// nunca datos internos de clientes de los negocios.
//
// ── Cómo promocionar a alguien como admin (sin UI) ────────────────
//   Opción 1) Env: agregá su email a ADMIN_EMAILS en .env (separado por coma):
//       ADMIN_EMAILS="tucorreo@dominio.com,otro@dominio.com"
//   Opción 2) Flag en la base (basta con uno de los dos):
//       -- Postgres (Neon; consola SQL del proyecto o psql con DATABASE_URL):
//       UPDATE "Usuario" SET "esAdmin" = true WHERE "email" = 'tucorreo@dominio.com';
//       -- o con Prisma:
//       await prisma.usuario.update({
//         where: { email: 'tucorreo@dominio.com' },
//         data: { esAdmin: true },
//       });

import prisma from './prisma';
import { planPorKey } from './planes';
import { toDateString } from './fecha';

// Un usuario es admin de la plataforma si tiene el flag esAdmin o su email
// está en ADMIN_EMAILS. Nunca confiar en el cliente: esto se evalúa en el server.
export function esAdmin(usuario) {
  if (!usuario) return false;
  if (usuario.esAdmin === true) return true;
  const emails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return emails.includes(String(usuario.email || '').toLowerCase());
}

// Registra en Auditoría el acceso al panel. Auditoría exige negocioId
// (Int requerido); usamos el primer negocio del usuario y, si no tiene
// ninguno, se saltea el log sin que la página deje de responder.
export async function registrarAccesoAdmin(usuario) {
  try {
    if (!usuario) return;
    const negocio = usuario.negocios?.[0] || usuario.miembros?.[0]?.negocio;
    if (!negocio) return;
    await prisma.auditoria.create({
      data: {
        accion: 'ACCESO_ADMIN',
        detalle: 'Acceso al panel de administración',
        negocioId: negocio.id,
        usuarioId: usuario.id,
      },
    });
  } catch {
    // El panel no debe colgarse si el log falla.
  }
}

// Mailto de ayuda pre-cargado para el dueño de un negocio en riesgo.
function armarMailto(negocio) {
  const email = negocio.usuario?.email || '';
  if (!email) return null;
  const saludo = negocio.usuario?.nombre ? `Hola ${negocio.usuario.nombre},` : 'Hola,';
  const asunto = encodeURIComponent('Una ayudita para arrancar con B&T Manager');
  const cuerpo = encodeURIComponent(
    `${saludo}\n\nTe escribimos de B&T: tu negocio "${negocio.nombre}" todavía no registró turnos ni ventas. ¿Te damos una mano para ponerlo en marcha? Respondé este mail y te contamos cómo.\n\nEquipo de B&T`
  );
  return `mailto:${email}?subject=${asunto}&body=${cuerpo}`;
}

const DIAS_ALTA = 14;

// Todo el resumen del panel admin en un solo objeto (solo agregados).
export async function construirResumenAdmin() {
  const ahora = new Date();
  const inicioHoy = new Date(ahora);
  inicioHoy.setHours(0, 0, 0, 0);

  // ── Crecimiento ───────────────────────────────────────────────
  const desde7 = new Date(ahora);
  desde7.setDate(desde7.getDate() - 7);

  const desde14 = new Date(ahora);
  desde14.setDate(desde14.getDate() - (DIAS_ALTA - 1));
  desde14.setHours(0, 0, 0, 0);

  const [negociosTotales, turnos7, ventas7, creados14, porRubro, porPlan] =
    await Promise.all([
      prisma.negocio.count(),
      prisma.turno.findMany({
        where: { fecha: { gte: desde7 } },
        distinct: ['negocioId'],
        select: { negocioId: true },
      }),
      prisma.venta.findMany({
        where: { fecha: { gte: desde7 } },
        distinct: ['negocioId'],
        select: { negocioId: true },
      }),
      prisma.negocio.findMany({
        where: { creadoEn: { gte: desde14 } },
        select: { creadoEn: true },
      }),
      prisma.negocio.groupBy({
        by: ['rubro'],
        _count: { _all: true },
        orderBy: { _count: { _all: 'desc' } },
      }),
      prisma.usuario.groupBy({
        by: ['plan'],
        where: { planConfirmado: true },
        _count: { _all: true },
        orderBy: { _count: { _all: 'desc' } },
      }),
    ]);

  const negociosActivos7dias = new Set([
    ...turnos7.map((t) => t.negocioId),
    ...ventas7.map((v) => v.negocioId),
  ]).size;

  const altasPorDia = new Map();
  for (let i = 0; i < DIAS_ALTA; i++) {
    const dia = new Date(desde14);
    dia.setDate(desde14.getDate() + i);
    altasPorDia.set(toDateString(dia), 0);
  }
  for (const n of creados14) {
    const clave = toDateString(n.creadoEn);
    if (altasPorDia.has(clave)) altasPorDia.set(clave, altasPorDia.get(clave) + 1);
  }

  // ── Actividad de hoy ──────────────────────────────────────────
  const [turnosCreadosHoy, ventasCreadasHoy] = await Promise.all([
    prisma.turno.count({ where: { fecha: { gte: inicioHoy } } }),
    prisma.venta.count({ where: { fecha: { gte: inicioHoy } } }),
  ]);

  // ── Suscripciones / planes ────────────────────────────────────
  const en7 = new Date(ahora);
  en7.setDate(en7.getDate() + 7);
  // Vigente = con vencimiento real futuro. Excluye `planVence: null`
  // (artefactos del modo desarrollo / seed): no son ingreso recurrente.
  const vigente = { planVence: { gt: ahora } };

  const [usuariosActivos, enPrueba, canceladas, porVencer7dias] = await Promise.all([
    prisma.usuario.findMany({
      where: { planConfirmado: true, ...vigente },
      select: { plan: true },
    }),
    prisma.usuario.count({ where: { planTrial: true, ...vigente } }),
    prisma.usuario.count({ where: { planCanceladoEn: { not: null } } }),
    prisma.usuario.count({ where: { planVence: { gte: ahora, lte: en7 } } }),
  ]);

  const ingresoEstimadoMensual = usuariosActivos.reduce((acc, u) => {
    const plan = planPorKey(u.plan);
    return acc + (plan?.precioNumero || 0);
  }, 0);

  // ── Negocios en riesgo ────────────────────────────────────────
  const hace48 = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const candidatos = await prisma.negocio.findMany({
    where: { creadoEn: { lte: hace48 } },
    select: {
      id: true,
      nombre: true,
      creadoEn: true,
      usuario: { select: { nombre: true, email: true } },
    },
    orderBy: { creadoEn: 'asc' },
    take: 500,
  });
  const idsCandidatos = candidatos.map((n) => n.id);
  const [turnosDe, ventasDe] = idsCandidatos.length
    ? await Promise.all([
        prisma.turno.findMany({
          where: { negocioId: { in: idsCandidatos } },
          distinct: ['negocioId'],
          select: { negocioId: true },
        }),
        prisma.venta.findMany({
          where: { negocioId: { in: idsCandidatos } },
          distinct: ['negocioId'],
          select: { negocioId: true },
        }),
      ])
    : [[], []];
  const conActividad = new Set([
    ...turnosDe.map((t) => t.negocioId),
    ...ventasDe.map((v) => v.negocioId),
  ]);
  const negociosEnRiesgo = candidatos
    .filter((n) => !conActividad.has(n.id))
    .slice(0, 25)
    .map((n) => ({
      negocioId: n.id,
      nombre: n.nombre,
      email: n.usuario?.email || '',
      creadoEn: n.creadoEn,
      mailto: armarMailto(n),
    }));

  // ── Feedback ──────────────────────────────────────────────────
  const feedback = await prisma.feedback.findMany({
    take: 30,
    orderBy: { creadoEn: 'desc' },
    select: {
      id: true,
      tipo: true,
      mensaje: true,
      ruta: true,
      creadoEn: true,
      negocio: { select: { nombre: true } },
    },
  });

  return {
    crecimiento: {
      negociosTotales,
      negociosActivos7dias,
      altasPorDia: [...altasPorDia.entries()].map(([fecha, cantidad]) => ({ fecha, cantidad })),
      porRubro: porRubro.map((r) => ({ rubro: r.rubro, cantidad: r._count._all })),
      porPlan: porPlan.map((p) => ({ plan: p.plan, cantidad: p._count._all })),
    },
    actividadHoy: { turnosCreadosHoy, ventasCreadasHoy },
    negociosEnRiesgo,
    suscripciones: {
      activas: usuariosActivos.length,
      enPrueba,
      canceladas,
      porVencer7dias,
      ingresoEstimadoMensual,
    },
    feedback: feedback.map((f) => ({
      id: f.id,
      tipo: f.tipo,
      mensaje: f.mensaje,
      ruta: f.ruta || null,
      creadoEn: f.creadoEn,
      negocioNombre: f.negocio?.nombre || '',
    })),
  };
}