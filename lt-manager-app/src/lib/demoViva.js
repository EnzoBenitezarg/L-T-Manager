// Demo viva: la cuenta demo se cargó un día y sin esto queda congelada
// (a la semana "este mes" da $0 y no hay turnos hoy). Al entrar, si el último
// cobro de la demo quedó atrás, corre todas sus fechas los días que falten
// para que la historia termine hoy. Solo toca los negocios de la cuenta demo.

import prisma from '@/lib/prisma';
import { emailDemo, diasDeAtraso } from '@/lib/demo';

// Tablas con negocioId y sus columnas de fecha. Cliente.fechaNacimiento no:
// un cumpleaños no se mueve. Los nombres son fijos (nunca vienen de afuera).
const POR_NEGOCIO = {
  Miembro: ['creadoEn'],
  Cliente: ['fechaIngreso', 'creadoEn'],
  Turno: ['fecha', 'confirmadoEn', 'recordatorioEnviadoEn', 'checkinAt', 'creadoEn'],
  Bloqueo: ['fecha', 'creadoEn'],
  Receso: ['fechaInicio', 'fechaFin', 'creadoEn'],
  ListaEspera: ['creadoEn'],
  Pago: ['fecha'],
  Producto: ['vencimiento', 'creadoEn'],
  Gasto: ['fecha'],
  Venta: ['fecha', 'anuladoEn'],
  Deuda: ['creadoEn'],
  DeudaAbono: ['fecha'],
  Presupuesto: ['creadoEn'],
  Proveedor: ['creadoEn'],
  Compra: ['fecha', 'vencimiento'],
  AbonoCompra: ['fecha'],
  MovimientoStock: ['fecha'],
  Auditoria: ['creadoEn'],
  MensajeProgramado: ['agendadoPara', 'enviadoEn', 'creadoEn'],
  MovimientoPuntos: ['creadoEn'],
  TarjetaSello: ['creadoEn'],
  ProgresoSello: ['creadoEn', 'actualizadoEn'],
  CierreComision: ['desde', 'hasta', 'creadoEn'],
  CheckIn: ['fecha'],
  Consentimiento: ['creadoEn'],
  Feedback: ['creadoEn'],
  Encuesta: ['creadoEn'],
  Pase: ['creadoEn'],
  SegmentoCliente: ['creadoEn'],
  Membresia: ['inicio', 'vence', 'creadoEn'],
  Clase: ['creadoEn'],
  Notificacion: ['createdAt'],
};

// Tablas sin negocioId: se llega por la tabla madre.
const POR_MADRE = [
  { tabla: 'PaseUso', columnas: ['fecha'], fk: 'paseId', madre: 'Pase' },
  { tabla: 'ReservaRespuesta', columnas: ['creadoEn'], fk: 'turnoId', madre: 'Turno' },
];

// Caja e InscripcionClase tienen un índice único con la fecha: si se corren
// de una, una fila puede chocar con otra que todavía no se movió. Se mandan
// lejos y se traen de vuelta, en dos pasos aparte.
const LEJOS = 36500;
const UNICAS = [
  { tabla: 'Caja', columnas: ['fecha'], donde: '"negocioId" = ANY($2)' },
  {
    tabla: 'InscripcionClase',
    columnas: ['fecha', 'creadoEn'],
    donde: '"claseId" IN (SELECT "id" FROM "Clase" WHERE "negocioId" = ANY($2))',
  },
];

const sumar = (columnas) => columnas.map((c) => `"${c}" = "${c}" + make_interval(days => $1::int)`).join(', ');
const update = (tabla, columnas, donde) => `UPDATE "${tabla}" SET ${sumar(columnas)} WHERE ${donde}`;

// Todas las demás tablas en una sola consulta (CTE que modifican datos):
// una ida y vuelta a la base en lugar de cuarenta.
function consultaGrande() {
  const partes = [
    ...Object.entries(POR_NEGOCIO).map(([tabla, columnas]) => update(tabla, columnas, '"negocioId" = ANY($2)')),
    ...POR_MADRE.map(({ tabla, columnas, fk, madre }) =>
      update(tabla, columnas, `"${fk}" IN (SELECT "id" FROM "${madre}" WHERE "negocioId" = ANY($2))`)
    ),
  ];
  return `WITH ${partes.map((u, i) => `t${i} AS (${u} RETURNING 1)`).join(', ')} SELECT 1`;
}

// Una vez por día y por proceso alcanza. Si falla, se reintenta a los 10 minutos
// (no en cada pantalla, para no frenar el panel).
let revisadoEl = '';
let falloA = 0;

export async function ponerDemoAlDia(usuario) {
  if (!usuario || usuario.email !== emailDemo()) return 0;
  const hoy = new Date().toDateString();
  if (revisadoEl === hoy || Date.now() - falloA < 10 * 60 * 1000) return 0;

  try {
    const negocios = await prisma.negocio.findMany({ where: { usuarioId: usuario.id }, select: { id: true } });
    const ids = negocios.map((n) => n.id);
    if (!ids.length) return 0;

    const dias = await prisma.$transaction(
      async (tx) => {
        // Dos visitas a la vez no corren las fechas dos veces.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(4242, 1)`;
        const [{ ultimo }] = await tx.$queryRaw`SELECT max("fecha") AS ultimo FROM "Pago" WHERE "negocioId" = ANY(${ids})`;
        const atraso = diasDeAtraso(ultimo);
        if (atraso === 0) return 0;

        for (const { tabla, columnas, donde } of UNICAS) {
          await tx.$executeRawUnsafe(update(tabla, columnas, donde), LEJOS, ids);
          await tx.$executeRawUnsafe(update(tabla, columnas, donde), atraso - LEJOS, ids);
        }
        await tx.$executeRawUnsafe(consultaGrande(), atraso, ids);
        return atraso;
      },
      { maxWait: 10000, timeout: 20000 }
    );

    revisadoEl = hoy;
    if (dias > 0) console.log(`[demo] fechas corridas ${dias} días para que la demo termine hoy`);
    return dias;
  } catch (error) {
    // Si falla, la demo se ve vieja pero el panel sigue andando.
    falloA = Date.now();
    console.error('[demo] no se pudo poner al día', error);
    return 0;
  }
}
