import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirAdmin } from '@/lib/apiSegura';
import { toDateString } from '@/lib/fecha';

function esFechaISO(v) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
}

async function cargarReceso(negocioId, id) {
  return prisma.receso.findFirst({ where: { id: Number(id), negocioId } });
}

// PATCH /api/recesos/[id] — editar fechas y/o motivo
export async function PATCH(request, { params }) {
  const ctxGuard = await exigirAdmin();
  if (ctxGuard instanceof Response) return ctxGuard;
  const { negocio } = ctxGuard;
  try {
    const { id } = await params;
    const target = await cargarReceso(negocio.id, id);
    if (!target) return NextResponse.json({ error: 'Ese receso no existe' }, { status: 404 });

    const body = await request.json();
    const data = {};
    if (body.motivo !== undefined) {
      data.motivo = String(body.motivo || '').trim() || null;
    }

    if (body.fechaInicio !== undefined || body.fechaFin !== undefined) {
      const fechaInicio = body.fechaInicio !== undefined ? String(body.fechaInicio).trim() : toDateString(target.fechaInicio);
      const fechaFin = body.fechaFin !== undefined ? String(body.fechaFin).trim() : toDateString(target.fechaFin);
      if (!esFechaISO(fechaInicio) || !esFechaISO(fechaFin)) {
        return NextResponse.json({ error: 'Fechas inválidas' }, { status: 400 });
      }
      const ini = new Date(`${fechaInicio}T00:00:00`);
      const fin = new Date(`${fechaFin}T23:59:59.999`);
      if (Number.isNaN(ini.getTime()) || Number.isNaN(fin.getTime())) {
        return NextResponse.json({ error: 'Fechas inválidas' }, { status: 400 });
      }
      if (fin < ini) {
        return NextResponse.json({ error: 'La fecha de fin no puede ser anterior a la de inicio' }, { status: 400 });
      }
      data.fechaInicio = ini;
      data.fechaFin = fin;
    }

    await prisma.receso.update({ where: { id: target.id }, data });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[recesos/[id]]', error);
    return NextResponse.json({ error: 'Error al actualizar el receso' }, { status: 500 });
  }
}

// DELETE /api/recesos/[id] — quitar días libres
export async function DELETE(request, { params }) {
  const ctxGuard = await exigirAdmin();
  if (ctxGuard instanceof Response) return ctxGuard;
  const { negocio } = ctxGuard;
  try {
    const { id } = await params;
    const target = await cargarReceso(negocio.id, id);
    if (!target) return NextResponse.json({ error: 'Ese receso no existe' }, { status: 404 });
    await prisma.receso.delete({ where: { id: target.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[recesos/[id]]', error);
    return NextResponse.json({ error: 'Error al eliminar el receso' }, { status: 500 });
  }
}