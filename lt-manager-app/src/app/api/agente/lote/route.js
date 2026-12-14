import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirNegocio, exigirAdmin, exigirModulo } from '@/lib/apiSegura';
import { HERRAMIENTAS } from '@/lib/iaHerramientas';
import { invalidarContexto } from '@/lib/agente/contexto';

// Deshacer lo último que cargó Milo. Solo borra cosas que él mismo creó en la
// última hora: la lista se comprueba contra la auditoría, no se le cree al navegador.

const UNA_HORA = 60 * 60 * 1000;
// Los turnos primero: apuntan a clientes y servicios.
const ORDEN = ['turno', 'bloqueo', 'espera', 'gasto', 'producto', 'servicio', 'cliente'];

// La herramienta que crea cada cosa: de ahí salen el permiso y la tabla.
const creadora = (entidad) =>
  Object.values(HERRAMIENTAS).find((d) => d.objetivo === entidad && !d.edicion && !d.plata);

const json = (datos, status = 200) => NextResponse.json(datos, { status });

function creadoEn(detalle) {
  try {
    return JSON.parse(detalle).creado || null;
  } catch {
    return null;
  }
}

export async function DELETE(request) {
  const base = await exigirNegocio();
  if (base instanceof Response) return base;
  const { negocio, usuario } = base;

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'El pedido no es válido.' }, 400);
  }

  const lista = Array.isArray(body?.creados) ? body.creados.slice(0, 50) : [];
  const pedidos = new Set(lista.map((c) => `${c?.entidad}:${c?.id}`));
  if (!pedidos.size) return json({ error: 'No hay nada para deshacer.' }, 400);

  const registros = await prisma.auditoria.findMany({
    where: {
      negocioId: negocio.id,
      usuarioId: usuario.id,
      accion: 'IA_ACCION_APLICADA',
      creadoEn: { gte: new Date(Date.now() - UNA_HORA) },
    },
    select: { detalle: true },
  });
  const creados = registros
    .map((r) => creadoEn(r.detalle))
    .filter((c) => c && pedidos.has(`${c.entidad}:${c.id}`));
  if (!creados.length) return json({ error: 'Ya no se puede deshacer.' }, 400);

  let borrados = 0;
  for (const entidad of ORDEN) {
    const ids = creados.filter((c) => c.entidad === entidad).map((c) => c.id);
    if (!ids.length) continue;

    const def = creadora(entidad);
    if (!def) continue;
    const permiso = def.soloAdmin ? await exigirAdmin() : await exigirModulo(def.modulo);
    if (permiso instanceof Response) return permiso;

    try {
      const r = await prisma[def.modeloPrisma || entidad].deleteMany({ where: { id: { in: ids }, negocioId: negocio.id } });
      borrados += r.count;
    } catch (error) {
      console.error('[agente/lote] no se pudo deshacer:', entidad, error?.message);
      return json({ error: 'No se pudo deshacer: ya se está usando en otro lado.' }, 409);
    }
  }

  invalidarContexto(negocio.id);

  try {
    await prisma.auditoria.create({
      data: {
        negocioId: negocio.id,
        usuarioId: usuario.id,
        accion: 'AGENTE_DESHACER',
        detalle: JSON.stringify({ creados, borrados }),
      },
    });
  } catch (error) {
    console.error('[agente/lote] no se pudo auditar el deshacer:', error?.message);
  }

  return json({ ok: true, borrados });
}
