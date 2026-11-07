import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirNegocio } from '@/lib/apiSegura';
import { invalidarContexto } from '@/lib/agente/contexto';

// Datos de ejemplo para el primer arranque. Se registran en Auditoría con sus
// ids para poder borrarlos después sin tocar los datos reales.
const CLIENTES = [
  { nombre: 'Ana Torres', telefono: '1145678901' },
  { nombre: 'Bruno Díaz', telefono: '1145678902' },
  { nombre: 'Carla Ruiz', telefono: '1145678903' },
  { nombre: 'Diego Paz', telefono: '1145678904' },
  { nombre: 'Elena Gil', telefono: '1145678905' },
];

const PRODUCTOS = [
  { nombre: 'Shampoo', precio: 4500, stock: 12 },
  { nombre: 'Acondicionador', precio: 4800, stock: 8 },
  { nombre: 'Cera para peinar', precio: 3900, stock: 15 },
  { nombre: 'Aceite para barba', precio: 5200, stock: 6 },
  { nombre: 'Perfume', precio: 12000, stock: 3 },
];

const SERVICIOS = [
  { nombre: 'Corte', precio: 6000, duracion: 30 },
  { nombre: 'Corte y barba', precio: 9000, duracion: 45 },
  { nombre: 'Color', precio: 15000, duracion: 90 },
];

export async function POST() {
  const ctx = await exigirNegocio();
  if (ctx instanceof Response) return ctx;
  const { negocio, usuario } = ctx;

  const existentes = await prisma.cliente.count({ where: { negocioId: negocio.id } });
  if (existentes > 0) {
    return NextResponse.json({ error: 'Este negocio ya tiene datos cargados.' }, { status: 409 });
  }

  const ids = { cliente: [], producto: [], servicio: [] };

  try {
    for (const cliente of CLIENTES) {
      const creado = await prisma.cliente.create({
        data: { negocioId: negocio.id, ...cliente },
        select: { id: true },
      });
      ids.cliente.push(creado.id);
    }
    for (const producto of PRODUCTOS) {
      const creado = await prisma.producto.create({
        data: { negocioId: negocio.id, ...producto },
        select: { id: true },
      });
      ids.producto.push(creado.id);
    }
    for (const servicio of SERVICIOS) {
      const creado = await prisma.servicio.create({
        data: { negocioId: negocio.id, ...servicio },
        select: { id: true },
      });
      ids.servicio.push(creado.id);
    }
  } catch (error) {
    console.error('[agente/demo] no se pudo cargar el ejemplo:', error?.message);
    return NextResponse.json({ error: 'No se pudieron cargar los datos de ejemplo.' }, { status: 500 });
  }

  await prisma.auditoria
    .create({
      data: {
        negocioId: negocio.id,
        usuarioId: usuario?.id ?? null,
        accion: 'AGENTE_DEMO',
        detalle: JSON.stringify({ ids, borrado: false }),
      },
    })
    .catch(() => null);

  invalidarContexto(negocio.id);

  return NextResponse.json({
    ok: true,
    creados: ids.cliente.length + ids.producto.length + ids.servicio.length,
  });
}

export async function DELETE() {
  const ctx = await exigirNegocio();
  if (ctx instanceof Response) return ctx;
  const { negocio, usuario } = ctx;

  const registro = await prisma.auditoria.findFirst({
    where: { negocioId: negocio.id, accion: 'AGENTE_DEMO' },
    orderBy: { id: 'desc' },
    select: { id: true, detalle: true },
  });

  if (!registro) return NextResponse.json({ error: 'No hay datos de ejemplo para borrar.' }, { status: 404 });

  let datos = null;
  try {
    datos = JSON.parse(registro.detalle || '{}');
  } catch {
    datos = null;
  }

  if (!datos?.ids || datos.borrado) {
    return NextResponse.json({ error: 'No hay datos de ejemplo para borrar.' }, { status: 404 });
  }

  let borrados = 0;
  try {
    const [c, p, s] = await Promise.all([
      prisma.cliente.deleteMany({ where: { negocioId: negocio.id, id: { in: datos.ids.cliente || [] } } }),
      prisma.producto.deleteMany({ where: { negocioId: negocio.id, id: { in: datos.ids.producto || [] } } }),
      prisma.servicio.deleteMany({ where: { negocioId: negocio.id, id: { in: datos.ids.servicio || [] } } }),
    ]);
    borrados = c.count + p.count + s.count;
  } catch (error) {
    console.error('[agente/demo] no se pudo borrar el ejemplo:', error?.message);
    return NextResponse.json({ error: 'No se pudieron borrar los datos de ejemplo.' }, { status: 500 });
  }

  await prisma.auditoria
    .update({
      where: { id: registro.id },
      data: { detalle: JSON.stringify({ ids: datos.ids, borrado: true, borrados }) },
    })
    .catch(() => null);

  await prisma.auditoria
    .create({
      data: {
        negocioId: negocio.id,
        usuarioId: usuario?.id ?? null,
        accion: 'AGENTE_DEMO_BORRADO',
        detalle: JSON.stringify({ borrados }),
      },
    })
    .catch(() => null);

  invalidarContexto(negocio.id);

  return NextResponse.json({ ok: true, borrados });
}
