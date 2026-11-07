import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';
import { limiteDeNegocio } from '@/lib/rateLimit';
import { invalidarContexto } from '@/lib/agente/contexto';

const MODULO = {
  cliente: 'clientes',
  producto: 'productos',
  servicio: 'servicios',
  gasto: 'gastos',
  turno: 'turnos',
};

const MAX_ITEMS = 30;

function json(datos, status = 200) {
  return NextResponse.json(datos, { status });
}

function numero(valor) {
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

function texto(valor, max = 80) {
  return String(valor || '').trim().slice(0, max);
}

async function crearCliente(negocioId, item) {
  const nombre = texto(item.nombre);
  if (nombre.length < 2) return null;
  const creado = await prisma.cliente.create({
    data: { negocioId, nombre, telefono: texto(item.telefono, 30) || null },
    select: { id: true },
  });
  return creado.id;
}

async function crearProducto(negocioId, item) {
  const nombre = texto(item.nombre);
  const precio = numero(item.precio);
  if (nombre.length < 2 || precio === null) return null;
  const creado = await prisma.producto.create({
    data: {
      negocioId,
      nombre,
      precio,
      stock: Math.max(0, Math.min(99999, Number(item.stock) || 0)),
    },
    select: { id: true },
  });
  return creado.id;
}

async function crearServicio(negocioId, item) {
  const nombre = texto(item.nombre);
  const precio = numero(item.precio);
  if (nombre.length < 2 || precio === null) return null;
  const creado = await prisma.servicio.create({
    data: {
      negocioId,
      nombre,
      precio,
      duracion: Math.max(5, Math.min(480, Number(item.duracion) || 30)),
    },
    select: { id: true },
  });
  return creado.id;
}

async function crearGasto(negocioId, item) {
  const concepto = texto(item.concepto);
  const monto = numero(item.monto);
  if (concepto.length < 2 || monto === null || monto <= 0) return null;
  const creado = await prisma.gasto.create({
    data: { negocioId, concepto, monto, categoria: texto(item.categoria, 40) || null },
    select: { id: true },
  });
  return creado.id;
}

async function crearTurno(negocioId, item) {
  const nombreCliente = texto(item.cliente);
  const nombreServicio = texto(item.servicio);
  if (!nombreCliente || !nombreServicio) return null;

  const fechaTexto = texto(item.fecha, 10);
  const horaTexto = texto(item.hora, 5) || '10:00';
  const fecha = new Date(`${fechaTexto}T${horaTexto}:00`);
  if (Number.isNaN(fecha.getTime())) return null;

  const servicio = await prisma.servicio.findFirst({
    where: { negocioId, nombre: { equals: nombreServicio, mode: 'insensitive' } },
    select: { id: true },
  });
  if (!servicio) return null;

  const ocupado = await prisma.turno.findFirst({
    where: { negocioId, fecha },
    select: { id: true },
  });
  if (ocupado) return null;

  let cliente = await prisma.cliente.findFirst({
    where: { negocioId, nombre: { equals: nombreCliente, mode: 'insensitive' } },
    select: { id: true },
  });
  if (!cliente) {
    cliente = await prisma.cliente.create({
      data: { negocioId, nombre: nombreCliente },
      select: { id: true },
    });
  }

  const creado = await prisma.turno.create({
    data: { negocioId, fecha, clienteId: cliente.id, servicioId: servicio.id, origen: 'PANEL' },
    select: { id: true },
  });
  return creado.id;
}

const CREADORES = {
  cliente: crearCliente,
  producto: crearProducto,
  servicio: crearServicio,
  gasto: crearGasto,
  turno: crearTurno,
};

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'El pedido no es válido.' }, 400);
  }

  const entidad = texto(body?.entidad, 20);
  if (!CREADORES[entidad]) return json({ error: 'Esa carga no existe.' }, 400);

  const ctx = await exigirModulo(MODULO[entidad]);
  if (ctx instanceof Response) return ctx;
  const { negocio, usuario } = ctx;

  const tope = await limiteDeNegocio(negocio.id, 'agente:lote', 20);
  if (tope) return json({ error: 'Demasiadas cargas seguidas. Probá en un rato.' }, 429);

  const items = Array.isArray(body?.items) ? body.items.slice(0, MAX_ITEMS) : [];
  if (!items.length) return json({ error: 'No hay nada para cargar.' }, 400);

  const ids = [];
  const errores = [];

  for (const item of items) {
    try {
      const id = await CREADORES[entidad](negocio.id, item || {});
      if (id) ids.push(id);
      else errores.push('un item no tenía los datos mínimos');
    } catch (error) {
      console.error('[agente/lote] fallo al crear', entidad, error?.message);
      errores.push('un item no se pudo guardar');
    }
  }

  invalidarContexto(negocio.id);

  try {
    await prisma.auditoria.create({
      data: {
        negocioId: negocio.id,
        usuarioId: usuario?.id ?? null,
        accion: 'AGENTE_LOTE',
        detalle: JSON.stringify({ entidad, creados: ids.length, ids }),
      },
    });
  } catch (error) {
    console.error('[agente/lote] no se pudo auditar:', error?.message);
  }

  return json({ ok: true, entidad, creados: ids.length, ids, errores });
}

export async function DELETE(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'El pedido no es válido.' }, 400);
  }

  const entidad = texto(body?.entidad, 20);
  if (!CREADORES[entidad]) return json({ error: 'Esa carga no existe.' }, 400);

  const ctx = await exigirModulo(MODULO[entidad]);
  if (ctx instanceof Response) return ctx;
  const { negocio, usuario } = ctx;

  const ids = Array.isArray(body?.ids)
    ? body.ids.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0).slice(0, MAX_ITEMS)
    : [];
  if (!ids.length) return json({ error: 'No hay nada para deshacer.' }, 400);

  const modelo = {
    cliente: prisma.cliente,
    producto: prisma.producto,
    servicio: prisma.servicio,
    gasto: prisma.gasto,
    turno: prisma.turno,
  }[entidad];

  let borrados = 0;
  try {
    const resultado = await modelo.deleteMany({ where: { id: { in: ids }, negocioId: negocio.id } });
    borrados = resultado.count;
  } catch (error) {
    console.error('[agente/lote] no se pudo deshacer:', error?.message);
    return json({ error: 'No se pudo deshacer.' }, 500);
  }

  invalidarContexto(negocio.id);

  try {
    await prisma.auditoria.create({
      data: {
        negocioId: negocio.id,
        usuarioId: usuario?.id ?? null,
        accion: 'AGENTE_DESHACER',
        detalle: JSON.stringify({ entidad, ids, borrados }),
      },
    });
  } catch (error) {
    console.error('[agente/lote] no se pudo auditar el deshacer:', error?.message);
  }

  return json({ ok: true, borrados });
}
