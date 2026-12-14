import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { leerSesion } from '@/lib/auth';
import { limiteDeNegocio } from '@/lib/rateLimit';
import { exigirNegocio, exigirAdmin, exigirModulo } from '@/lib/apiSegura';
import { invalidarContexto } from '@/lib/agente/contexto';
import { HERRAMIENTAS, prepararAccion, metodoDe, esNuevo } from '@/lib/iaHerramientas';

// Se delegan a los handlers reales en vez de escribir directo con Prisma: así la
// autorización, el aislamiento por negocio y las reglas del módulo (disponibilidad,
// bloqueos, choques de horario, capacidad, deduplicación) se cumplen una sola vez.
import { POST as postClientes } from '@/app/api/clientes/route';
import { PUT as putClientes } from '@/app/api/clientes/[id]/route';
import { POST as postServicios } from '@/app/api/servicios/route';
import { PUT as putServicios } from '@/app/api/servicios/[id]/route';
import { POST as postProductos } from '@/app/api/productos/route';
import { PUT as putProductos } from '@/app/api/productos/[id]/route';
import { POST as postTurnos } from '@/app/api/turnos/route';
import { PATCH as patchTurnos } from '@/app/api/turnos/[id]/route';
import { POST as postGastos } from '@/app/api/gastos/route';
import { PUT as putGastos } from '@/app/api/gastos/[id]/route';
import { POST as postCobros } from '@/app/api/cobros/route';
import { POST as postVentas } from '@/app/api/ventas/route';
import { POST as postDeudas, PATCH as patchDeudas } from '@/app/api/deudas/route';
import { POST as postCaja } from '@/app/api/caja/route';
import { POST as postBloqueos } from '@/app/api/bloqueos/route';
import { POST as postEspera } from '@/app/api/espera/route';
import { POST as postCompras } from '@/app/api/compras/route';

const HANDLERS = {
  crear_cliente: postClientes,
  editar_cliente: putClientes,
  crear_servicio: postServicios,
  editar_servicio: putServicios,
  crear_producto: postProductos,
  editar_producto: putProductos,
  crear_turno: postTurnos,
  editar_turno: patchTurnos,
  crear_gasto: postGastos,
  editar_gasto: putGastos,
  cobrar: postCobros,
  vender: postVentas,
  anotar_fiado: postDeudas,
  cobrar_fiado: patchDeudas,
  guardar_caja: postCaja,
  bloquear_horario: postBloqueos,
  anotar_espera: postEspera,
  cargar_compra: postCompras,
};

const ACCION_AUDITORIA = 'IA_ACCION_APLICADA';

// Cada módulo responde con una envoltura distinta ({cliente}, {turno}, la entidad
// suelta...). Se normaliza a la entidad para que la auditoría y el reintento
// tengan algo que mostrar sin adivinar.
function entidadCreada(datos) {
  if (!datos || typeof datos !== 'object') return null;
  return datos.cliente || datos.servicio || datos.producto || datos.turno || datos.gasto || datos;
}

function error(mensaje, status = 400, extra = {}) {
  return NextResponse.json({ error: mensaje, ...extra }, { status });
}

/** Arma la llamada interna al handler del módulo con los datos ya validados. */
async function delegar(tool, preparacion) {
  const def = HERRAMIENTAS[tool];
  const metodo = metodoDe(def, !!def.edicion);
  const ruta = def.edicion ? `${def.ruta}/${preparacion.entidadId}` : def.ruta;

  const req = new NextRequest(new URL(`https://ia.local${ruta}`), {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(preparacion.cuerpo),
  });
  const ctx = { params: Promise.resolve({ id: String(preparacion.entidadId ?? '') }) };

  const res = await HANDLERS[tool](req, ctx);
  const texto = await res.text();
  let datos = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    datos = null;
  }
  return { ok: res.ok, status: res.status, datos };
}

export async function POST(request) {
  const ctxGuard = await exigirNegocio();
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;

  const tope = await limiteDeNegocio(negocio.id, 'ia:accion', 120);
  if (tope) {
    return error('Llegaste al tope de acciones del asistente. Se reinicia en una hora.', 429);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return error('La solicitud no es válida.', 400);
  }

  const { id, tool, args, huella, clienteNuevoId } = body || {};
  if (typeof tool !== 'string' || !HERRAMIENTAS[tool]) {
    return error('Esa acción no existe.', 400);
  }
  if (typeof args !== 'object' || args === null || Array.isArray(args)) {
    return error('La acción no trae datos.', 400);
  }

  // El id distingue un doble clic de un pedido nuevo igual: el mismo gasto puede
  // cargarse todos los días, pero la misma propuesta se aplica una sola vez.
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) {
    return error('La propuesta venció. Vuelve a pedirla.', 409);
  }

  // La huella es obligatoria: ata la aprobación del usuario a la propuesta
  // exacta que vio. Sin ella se perdería el control de concurrencia.
  if (typeof huella !== 'string' || !huella) {
    return error('La propuesta venció. Vuelve a pedirla para verla de nuevo.', 409);
  }

  const def = HERRAMIENTAS[tool];

  // Permiso antes de tocar la base: misma regla que aplica el módulo real.
  const ctx = def.soloAdmin
    ? await exigirAdmin()
    : def.modulo
      ? await exigirModulo(def.modulo)
      : await exigirNegocio();
  if (ctx instanceof Response) return ctx;

  // Se vuelve a preparar contra el estado actual. Si el registro cambió entre que
  // se propuso y que se aprobó, la huella no coincide y se frena.
  const prep = await prepararAccion({ negocioId: negocio.id, tool, args });
  if (!prep.ok) return error(prep.error, 400);
  let { preparacion } = prep;

  if (huella !== preparacion.huella) {
    return error(
      'Este registro cambió desde que te lo mostré. Vuelve a pedirlo para ver los datos actualizados.',
      409
    );
  }

  // Acción atada a un cliente que se creó en la misma tarjeta: la huella se
  // comprobó con el nombre (lo que vio el usuario) y ahora se aplica con el id
  // real, siempre que ese cliente sea de este negocio y se llame igual.
  if (esNuevo(args.cliente)) {
    const nuevo = Number(clienteNuevoId);
    const cliente = Number.isInteger(nuevo)
      ? await prisma.cliente.findFirst({ where: { id: nuevo, negocioId: negocio.id }, select: { id: true, nombre: true } })
      : null;
    if (!cliente || cliente.nombre.trim().toLowerCase() !== args.cliente.nuevo.trim().toLowerCase()) {
      return error(`Primero hay que crear a ${args.cliente.nuevo}.`, 409);
    }
    const real = await prepararAccion({ negocioId: negocio.id, tool, args: { ...args, cliente: String(cliente.id) } });
    if (!real.ok) return error(real.error, 400);
    preparacion = { ...real.preparacion, huella: preparacion.huella };
  }

  // Idempotencia: si la misma acción ya se aplicó, no se ejecuta dos veces.
  const previa = await prisma.auditoria.findFirst({
    where: { negocioId: negocio.id, accion: ACCION_AUDITORIA, detalle: { contains: id } },
    select: { id: true, detalle: true },
  });
  if (previa) {
    let registro = null;
    try {
      registro = JSON.parse(previa.detalle || '{}').resultado || null;
    } catch {
      registro = null;
    }
    return NextResponse.json({
      ok: true,
      yaAplicada: true,
      mensaje: 'Esta acción ya se había aplicado.',
      preparacion,
      resultado: registro,
    });
  }

  let delegado;
  try {
    delegado = await delegar(tool, preparacion);
  } catch (errorInterno) {
    console.error('[ia/accion] fallo al delegar:', tool, errorInterno);
    return error('No se pudo aplicar la acción. Prueba de nuevo.', 500);
  }

  if (!delegado.ok) {
    const detalle = delegado.datos?.error;
    console.warn('[ia/accion] el módulo rechazó la acción:', tool, delegado.status, detalle);
    return error(detalle || 'El módulo rechazó la acción.', delegado.status >= 500 ? 500 : 400);
  }

  invalidarContexto(negocio.id);

  const idCreado = def.edicion || def.plata ? null : entidadCreada(delegado.datos)?.id;
  const creado = idCreado ? { entidad: def.objetivo, id: idCreado } : null;
  const usuarioId = await leerSesion();
  try {
    await prisma.auditoria.create({
      data: {
        negocioId: negocio.id,
        usuarioId,
        accion: ACCION_AUDITORIA,
        detalle: JSON.stringify({
          id,
          huella: preparacion.huella,
          tool,
          nivel: preparacion.nivel,
          entidad: preparacion.entidad,
          entidadId: preparacion.entidadId,
          cambios: preparacion.cambios,
          cuerpo: preparacion.cuerpo,
          creado,
          resultado: delegado.datos?.gasto || delegado.datos?.turno || delegado.datos?.servicio || delegado.datos?.producto || entidadCreada(delegado.datos),
        }),
      },
    });
  } catch (errorAuditoria) {
    // La acción ya se aplicó; que falle el registro de auditoría no la revierte.
    console.error('[ia/accion] no se pudo auditar:', errorAuditoria);
  }

  return NextResponse.json({
    ok: true,
    mensaje: `${preparacion.verbo} con éxito.`,
    preparacion,
    creado,
    resultado: delegado.datos || null,
  });
}
