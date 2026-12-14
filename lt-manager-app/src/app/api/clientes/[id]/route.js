import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { estadoMembresia } from '@/lib/membresia';
import { serializarFicha } from '@/lib/ficha';
import { parseConfig } from '@/lib/negocioConfig';
import { moraDeDeuda } from '@/lib/fiados';
import { limpiarTelefono, telefonoValido } from '@/lib/telefonos';
import { generarTokenValorar } from '@/lib/tokens';

// GET /api/clientes/[id] — detalle con historial
export async function GET(request, { params }) {
  const ctxGuard = await exigirModulo('clientes');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const { id } = await params;
    const cliente = await prisma.cliente.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
      include: {
        turnos: {
          orderBy: { fecha: 'desc' },
          include: {
            servicio: true,
            pago: true,
            reservasRespuestas: { include: { pregunta: true }, orderBy: { preguntaId: 'asc' } },
          },
        },
        deudas: { orderBy: { creadoEn: 'desc' }, include: { abonos: true } },
        presupuestos: { orderBy: { creadoEn: 'desc' } },
        movimientosPuntos: { orderBy: { creadoEn: 'desc' }, take: 30 },
        progresosSello: {
          include: { tarjeta: { include: { servicio: { select: { id: true, nombre: true } } } } },
        },
        checkIns: { orderBy: { fecha: 'desc' }, take: 10 },
      },
    });
    if (!cliente) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });

    const fiados = parseConfig(negocio.config)?.fiados;
    const deudas = (cliente.deudas || []).map((d) => ({ ...d, ...moraDeDeuda(d, fiados) }));
    const totalDeuda = Math.round(
      deudas
        .filter((d) => d.estado === 'ABIERTA')
        .reduce((s, d) => s + Number(d.saldo || 0), 0) * 100
    ) / 100;
    const totalMora = Math.round(
      deudas.filter((d) => d.estado === 'ABIERTA').reduce((s, d) => s + d.moraImporte, 0) * 100
    ) / 100;

    const totalGastado = cliente.turnos.reduce((acc, t) => {
      if (t.pago) acc += Number(t.pago.monto);
      return acc;
    }, 0);
    const turnosCompletados = cliente.turnos.filter((t) => t.estado === 'COMPLETADO').length;
    const noShows = cliente.turnos.filter((t) => t.estado === 'NO_SHOW').length;

    const agregadoEncuestas = await prisma.encuesta.aggregate({
      where: { negocioId: negocio.id, clienteId: cliente.id },
      _count: true,
      _avg: { valoracion: true },
    });
    const cantidadEncuestas = agregadoEncuestas._count;
    const promedioEncuesta = cantidadEncuestas
      ? Math.round((agregadoEncuestas._avg.valoracion || 0) * 10) / 10
      : null;

    const ultimoCompletado = cliente.turnos.find((t) => t.estado === 'COMPLETADO');
    let encuestaLink = null;
    if (ultimoCompletado && telefonoValido(cliente.telefono)) {
      const vToken = generarTokenValorar({
        negocioId: negocio.id,
        clienteId: cliente.id,
        turnoId: ultimoCompletado.id,
      });
      const origin = new URL(request.url).origin;
      const servicio = ultimoCompletado.servicio?.nombre || 'el servicio';
      const texto = `Hola ${cliente.nombre}, ¿cómo te fue con ${servicio}? Dejanos tu valoración: ${origin}/valorar/${vToken}`;
      encuestaLink = `https://wa.me/${limpiarTelefono(cliente.telefono)}?text=${encodeURIComponent(texto)}`;
    }

    const membresia = negocio.rubro === 'GIMNASIO' ? estadoMembresia(cliente.turnos) : null;

    const actividad = [];
    for (const t of cliente.turnos) {
      actividad.push({
        tipo: 'TURNO',
        fecha: t.fecha,
        titulo: t.servicio?.nombre || 'Turno',
        detalle: `${t.estado} · ${t.pago ? '$' + t.pago.monto : 'sin cobrar'}`,
      });
    }
    for (const d of cliente.deudas || []) {
      actividad.push({
        tipo: 'DEUDA',
        fecha: d.creadoEn,
        titulo: `Deuda de ${d.concepto}`,
        detalle: `saldo $${d.saldo} (${d.estado})`,
      });
      for (const a of d.abonos || []) {
        actividad.push({
          tipo: 'ABONO',
          fecha: a.fecha,
          titulo: 'Abono a deuda',
          detalle: `$${a.monto} (${a.metodo})`,
        });
      }
    }
    for (const p of cliente.presupuestos || []) {
      actividad.push({
        tipo: 'PRESUPUESTO',
        fecha: p.creadoEn,
        titulo: `Presupuesto Nº ${p.numero}`,
        detalle: p.estado,
      });
    }
    for (const m of cliente.movimientosPuntos || []) {
      const signo = m.tipo === 'CANJE' ? -1 : 1;
      actividad.push({
        tipo: 'PUNTOS',
        fecha: m.creadoEn,
        titulo: `${signo > 0 ? '+' : ''}${signo * m.puntos} puntos`,
        detalle: m.descripcion || m.tipo,
      });
    }
    for (const c of cliente.checkIns || []) {
      actividad.push({
        tipo: 'CHECKIN',
        fecha: c.fecha,
        titulo: 'Ingreso al local',
        detalle: 'Check-in',
      });
    }
    actividad.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

    return NextResponse.json({
      ...cliente,
      deudas,
      totalDeuda,
      totalMora,
      totalGastado: Math.round(totalGastado * 100) / 100,
      turnosCompletados,
      noShows,
      cantidadEncuestas,
      promedioEncuesta,
      encuestaLink,
      membresia,
      actividad: actividad.slice(0, 50),
    });
  } catch (error) {
    console.error('[clientes/[id]]', error);
    return NextResponse.json({ error: 'Error al obtener cliente' }, { status: 500 });
  }
}

// PUT /api/clientes/[id] — actualizar cliente
export async function PUT(request, { params }) {
  const ctxGuard = await exigirModulo('clientes');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const { id } = await params;
    const body = await request.json();
    const { nombre, dni, telefono, email, etiquetas, puntos, ficha, fechaNacimiento, topeCredito, bloqueado, esMayorista } =
      body;

    const data = {};
    if (nombre !== undefined) {
      if (!nombre?.trim()) {
        return NextResponse.json({ error: 'El nombre es requerido' }, { status: 400 });
      }
      data.nombre = nombre.trim();
    }
    if (dni !== undefined) data.dni = dni?.trim() || null;
    if (telefono !== undefined) data.telefono = telefono?.trim() || null;
    if (email !== undefined) data.email = email?.trim() || null;
    if (etiquetas !== undefined) data.etiquetas = etiquetas?.trim() || null;
    if (fechaNacimiento !== undefined) data.fechaNacimiento = fechaNacimiento ? new Date(fechaNacimiento) : null;
    if (topeCredito !== undefined && topeCredito !== null && topeCredito !== '') {
      const topeNum = Number(topeCredito);
      if (!Number.isFinite(topeNum) || topeNum < 0) {
        return NextResponse.json({ error: 'El tope de crédito debe ser un número positivo' }, { status: 400 });
      }
      data.topeCredito = Math.round(topeNum * 100) / 100;
    } else if (topeCredito === null || topeCredito === '') {
      data.topeCredito = null;
    }
    if (ficha) {
      data.notas = serializarFicha(ficha);
    }
    if (bloqueado !== undefined) {
      if (typeof bloqueado !== 'boolean') {
        return NextResponse.json({ error: 'El campo bloqueado debe ser un booleano' }, { status: 400 });
      }
      data.bloqueado = bloqueado;
    }
    if (esMayorista !== undefined) {
      if (typeof esMayorista !== 'boolean') {
        return NextResponse.json({ error: 'El campo esMayorista debe ser un booleano' }, { status: 400 });
      }
      data.esMayorista = esMayorista;
    }

    const idNum = Number(id);
    const actual = await prisma.cliente.findFirst({
      where: { id: idNum, negocioId: negocio.id },
      select: { puntos: true },
    });
    if (!actual) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });

    const movimientos = [];
    if (puntos !== undefined && puntos !== null && puntos !== '' && Number.isFinite(Number(puntos))) {
      const nuevo = Math.max(0, Math.floor(Number(puntos)));
      const delta = nuevo - (Number(actual.puntos) || 0);
      data.puntos = nuevo;
      if (delta !== 0) {
        movimientos.push(
          prisma.movimientoPuntos.create({
            data: {
              negocioId: negocio.id,
              clienteId: idNum,
              tipo: delta < 0 ? 'CANJE' : 'AJUSTE',
              puntos: Math.abs(delta),
              descripcion: delta < 0 ? 'Puntos canjeados desde la ficha' : 'Puntos sumados desde la ficha',
            },
          })
        );
      }
    }

    await prisma.$transaction([
      prisma.cliente.updateMany({ where: { id: idNum, negocioId: negocio.id }, data }),
      ...movimientos,
    ]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[clientes/[id]]', error);
    return NextResponse.json({ error: 'Error al actualizar cliente' }, { status: 500 });
  }
}

// DELETE /api/clientes/[id] — eliminar cliente
export async function DELETE(request, { params }) {
  const ctxGuard = await exigirModulo('clientes');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const { id } = await params;
    await prisma.cliente.deleteMany({ where: { id: Number(id), negocioId: negocio.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[clientes/[id]]', error);
    return NextResponse.json({ error: 'Error al eliminar cliente' }, { status: 500 });
  }
}