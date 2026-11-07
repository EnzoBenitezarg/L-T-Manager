import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirNegocio, exigirAdmin } from '@/lib/apiSegura';
import { parseConfig } from '@/lib/negocioConfig';
import { ejecutarAutomatizaciones } from '@/lib/jobs';
import { limiteDeNegocio } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

function cleanTel(tel) {
  return (tel || '').replace(/[^\d]/g, '');
}

function cuerpoReactivacion(negocio, cliente) {
  return `¡Hola ${cliente.nombre || 'que tal'}! 😊 Hace tiempo que no te vemos en ${negocio.nombre}. Te preparamos una atención especial para tu vuelta. ¿Te anotás?`;
}

// GET /api/mensajes-programados
// Corre las automatizaciones del negocio (jobs lazy e idempotentes) y devuelve
// el buzón de mensajes listos para enviar + la configuración disponible.
// GET /api/mensajes-programados?candidatos=1 — clientes en riesgo (sin turnos en N días)
export async function GET(request) {
  const base = await exigirNegocio();
  if (base instanceof Response) return base;

  const negocio = base.negocio;
  const url = new URL(request.url);
  const candidatos = url.searchParams.get('candidatos') === '1';

  if (candidatos) {
    const config = parseConfig(negocio.config);
    const dias = Number(config.automatizaciones?.reactivacion?.dias) || 30;
    const limite = new Date();
    limite.setDate(limite.getDate() - dias);
    limite.setHours(0, 0, 0, 0);

    const clientes = await prisma.cliente.findMany({
      where: { negocioId: negocio.id, telefono: { not: null } },
      select: { id: true, nombre: true, telefono: true, etiquetas: true },
      orderBy: { nombre: 'asc' },
    });

    const turnos = await prisma.turno.findMany({
      where: { negocioId: negocio.id, fecha: { lt: limite } },
      select: { clienteId: true, fecha: true },
      orderBy: { fecha: 'desc' },
    });
    const ultimoTurno = new Map();
    for (const t of turnos) {
      if (!ultimoTurno.has(t.clienteId)) ultimoTurno.set(t.clienteId, t.fecha);
    }

    const ids = clientes.map((c) => c.id);
    const mensajesPrevios = await prisma.mensajeProgramado.findMany({
      where: { negocioId: negocio.id, tipo: 'REACTIVACION', clienteId: { in: ids }, creadoEn: { gte: limite } },
      select: { clienteId: true },
    });
    const yaGenerado = new Set(mensajesPrevios.map((m) => m.clienteId));

    const conVueltaReciente = new Set(
      await prisma.turno.findMany({ where: { negocioId: negocio.id, fecha: { gte: limite } }, select: { clienteId: true } }).then((ts) => ts.map((t) => t.clienteId))
    );

    const lista = clientes
      .filter((c) => !conVueltaReciente.has(c.id))
      .map((c) => ({
        id: c.id,
        nombre: c.nombre,
        telefono: c.telefono,
        etiquetas: c.etiquetas || '',
        ultimoTurno: ultimoTurno.get(c.id) || null,
        diasInactivo: ultimoTurno.get(c.id)
          ? Math.max(0, Math.floor((Date.now() - new Date(ultimoTurno.get(c.id)).getTime()) / 86400000))
          : dias,
        yaGenerado: yaGenerado.has(c.id),
      }));

    return NextResponse.json({ ok: true, candidatos: lista, dias });
  }

  const resultados = await ejecutarAutomatizaciones(negocio);

  const [estado, config] = await Promise.all([
    prisma.negocio.findUnique({
      where: { id: negocio.id },
      include: {
        mensajesProgramados: {
          orderBy: [{ estado: 'asc' }, { agendadoPara: 'desc' }],
          include: { turno: { select: { fecha: true, estado: true } }, cliente: { select: { nombre: true } } },
        },
      },
    }),
    prisma.negocio.findUnique({ where: { id: negocio.id } }),
  ]);

  const todos = estado.mensajesProgramados || [];
  const pendientes = todos.filter((m) => m.estado === 'PENDIENTE');
  const historial = todos.filter((m) => m.estado !== 'PENDIENTE').slice(0, 50);

  return NextResponse.json({
    ok: true,
    resultados,
    buzon: { pendientes, historial },
    automatizaciones: parseConfig(config.config).automatizaciones,
    notificaciones: parseConfig(config.config).notificaciones,
  });
}

// POST /api/mensajes-programados
// Sin body: "Generar ahora" (fuerza la corrida de todos los jobs).
// body: { accion: 'reactivar', clienteIds: [] } — win-back a demanda.
export async function POST(request) {
  const base = await exigirAdmin();
  if (base instanceof Response) return base;

  const negocio = base.negocio;
  let body = {};
  try {
    body = await request.json();
  } catch {}

  // Cada corrida genera mensajes reales que salen a clientes. Tope por negocio
  // para que un bucle en el panel no se convierta en una andanada de WhatsApp.
  const tope = await limiteDeNegocio(negocio.id, 'mensajes:generar', 20);
  if (tope) {
    return NextResponse.json(
      { error: 'Llegaste al tope de generación de mensajes. Se reinicia en una hora.' },
      { status: 429, headers: { 'Retry-After': String(tope.reintentarEn) } }
    );
  }

  if (body.accion === 'reactivar') {
    const ids = Array.from(new Set((body.clienteIds || []).map(Number).filter(Boolean)));
    if (ids.length === 0) {
      return NextResponse.json({ error: 'Elegí al menos un cliente' }, { status: 400 });
    }
    // Tope de fan-out: un pedido no puede generar miles de mensajes de una.
    if (ids.length > 500) {
      return NextResponse.json({ error: 'Máximo 500 clientes por tanda' }, { status: 400 });
    }
    const config = parseConfig(negocio.config);
    const dias = Number(config.automatizaciones?.reactivacion?.dias) || 30;
    const limite = new Date();
    limite.setDate(limite.getDate() - dias);
    limite.setHours(0, 0, 0, 0);

    const clientes = await prisma.cliente.findMany({
      where: { negocioId: negocio.id, id: { in: ids }, telefono: { not: null } },
      select: { id: true, nombre: true, telefono: true },
    });

    const mensajesPrevios = await prisma.mensajeProgramado.findMany({
      where: { negocioId: negocio.id, tipo: 'REACTIVACION', clienteId: { in: ids }, creadoEn: { gte: limite } },
      select: { clienteId: true },
    });
    const yaGenerado = new Set(mensajesPrevios.map((m) => m.clienteId));

    const turnosRecientes = await prisma.turno.findMany({
      where: { negocioId: negocio.id, clienteId: { in: ids }, fecha: { gte: limite } },
      select: { clienteId: true },
    });
    const conTurno = new Set(turnosRecientes.map((t) => t.clienteId));

    let generados = 0;
    const omitidos = [];
    for (const c of clientes) {
      if (yaGenerado.has(c.id) || conTurno.has(c.id)) {
        omitidos.push(c.nombre);
        continue;
      }
      const cuerpo = cuerpoReactivacion(negocio, c);
      const solo = cleanTel(c.telefono);
      await prisma.mensajeProgramado.create({
        data: {
          negocioId: negocio.id,
          tipo: 'REACTIVACION',
          destino: c.telefono,
          cuerpo,
          linkWhatsApp: solo ? `https://wa.me/${solo}?text=${encodeURIComponent(cuerpo)}` : null,
          clienteId: c.id,
          agendadoPara: new Date(),
        },
      });
      generados += 1;
    }

    return NextResponse.json({ ok: true, generados, omitidos });
  }

  const resultados = await ejecutarAutomatizaciones(negocio, { forzar: true });

  const pendientes = await prisma.mensajeProgramado.findMany({
    where: { negocioId: negocio.id, estado: 'PENDIENTE' },
    orderBy: { agendadoPara: 'desc' },
    include: { turno: { select: { fecha: true, estado: true } }, cliente: { select: { nombre: true } } },
  });

  return NextResponse.json({ ok: true, resultados, buzon: { pendientes } });
}