import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { parseConfig } from '@/lib/negocioConfig';
import { generarOfertaCancelacion } from '@/lib/jobs';
import { obtenerSlotsLibres, bloquearDia } from '@/lib/agenda';
import { validarTurno } from '@/lib/turnos';
import { claveDe, excedido, respuestaLimite, HORA } from '@/lib/rateLimit';

// Cambiar o anular un turno pide los últimos 4 dígitos del teléfono: el link se
// reenvía por WhatsApp. Son 10.000 combinaciones, así que los fallos se cuentan.
async function rechazoPorTelefono(turno, ingresado) {
  const compuertas = [{ clave: claveDe('confirmar:tel', turno.id, HORA), limite: 5 }];
  const opciones = { ventanaMs: HORA };
  const bloqueado = await excedido(compuertas, { ...opciones, contar: false });
  if (bloqueado) return respuestaLimite(bloqueado);
  const guardado = String(turno.cliente?.telefono || '').replace(/\D/g, '');
  const digitos = String(ingresado || '').replace(/\D/g, '');
  if (digitos.length >= 4 && guardado.endsWith(digitos)) return null;
  await excedido(compuertas, opciones);
  return NextResponse.json({ error: 'El teléfono no coincide con el de la reserva' }, { status: 403 });
}

// GET /api/confirmar/[token] — información pública de un turno para confirmar/cancelar
export async function GET(request, { params }) {
  try {
    const { token } = await params;
    const turno = await prisma.turno.findFirst({
      where: { tokenConfirmacion: String(token) },
      include: {
        negocio: true,
        servicio: true,
        cliente: true,
      },
    });
    if (!turno) {
      return NextResponse.json({ error: 'Link de turno no válido o expirado' }, { status: 404 });
    }
    return NextResponse.json({
      ok: true,
      turno: {
        id: turno.id,
        negocio: turno.negocio.nombre,
        rubro: turno.negocio.rubro,
        servicio: turno.servicio?.nombre,
        precio: turno.servicio?.precio,
        cliente: turno.cliente?.nombre,
        fecha: turno.fecha,
        estado: turno.estado,
        confirmado: turno.confirmado,
        senia: turno.senia,
        origen: turno.origen,
        checkinAt: turno.checkinAt,
      },
    });
  } catch (error) {
    console.error('[confirmar/[token]]', error);
    return NextResponse.json({ error: 'Error al obtener el turno' }, { status: 500 });
  }
}

// POST /api/confirmar/[token] — { accion: 'confirmar' | 'cancelar', telefono: '1234' }
// Cancelar requiere verificar los últimos 4 dígitos del teléfono del turno, para
// evitar que cualquiera que reciba el link (reenviado por WhatsApp) anule un turno ajeno.
export async function POST(request, { params }) {
  try {
    const { token } = await params;
    const body = await request.json();
    const { accion } = body;

    const turno = await prisma.turno.findFirst({
      where: { tokenConfirmacion: String(token) },
      include: { cliente: true, servicio: true, negocio: true },
    });
    if (!turno) {
      return NextResponse.json({ error: 'Link de turno no válido o expirado' }, { status: 404 });
    }
    // Un turno completado, cancelado o con no-show no se puede modificar desde el link
    if (['COMPLETADO', 'CANCELADO', 'NO_SHOW'].includes(turno.estado)) {
      return NextResponse.json({ error: 'Este turno ya fue resuelto' }, { status: 400 });
    }

    if (accion === 'cancelar') {
      const rechazo = await rechazoPorTelefono(turno, body.telefono);
      if (rechazo) return rechazo;
      const actualizado = await prisma.turno.update({
        where: { id: turno.id },
        data: { estado: 'CANCELADO', confirmado: false, confirmadoEn: null },
      });
      // El cliente libera su hueco: ofrecerlo a la lista de espera del negocio.
      const config = parseConfig(turno.negocio.config);
      try {
        await generarOfertaCancelacion(turno.negocio, actualizado, config);
      } catch (error) {
        console.error('Error al ofertar el hueco cancelado desde el link:', error);
      }
      return NextResponse.json({ ok: true, accion });
    }

    if (accion === 'confirmar') {
      await prisma.turno.update({
        where: { id: turno.id },
        data: { confirmado: true, confirmadoEn: new Date() },
      });
      return NextResponse.json({ ok: true, accion });
    }

    if (accion === 'checkin') {
      // El cliente aporta su código QR de llegada al negocio (sin teléfono).
      if (turno.checkinAt) {
        return NextResponse.json({ ok: true, accion, yaRegistrado: true });
      }
      await prisma.turno.update({
        where: { id: turno.id },
        data: { checkinAt: new Date(), confirmado: true, confirmadoEn: new Date() },
      });
      return NextResponse.json({ ok: true, accion });
    }

    if (accion === 'reagendar') {
      const etapa = body.etapa;

      // etapa 'slots' — devuelve las horas libres del servicio para un día.
      // Se consulta contra este mismo negocio (por token), sin depender de que
      // el negocio tenga reservas online habilitadas.
      if (etapa === 'slots') {
        const { fecha } = body;
        if (!fecha) {
          return NextResponse.json({ error: 'Faltó la fecha' }, { status: 400 });
        }
        const slots = await obtenerSlotsLibres({
          negocioId: turno.negocioId,
          servicioId: turno.servicioId,
          fecha: String(fecha),
          // Mismo profesional, y sin contar el propio turno como ocupado.
          profesionalId: turno.profesionalId,
          ignorarTurnoId: turno.id,
        });
        return NextResponse.json({ ok: true, slots });
      }

      // etapa 'confirmar' — revalida en el server y mueve la fecha del turno.
      if (etapa === 'confirmar') {
        const rechazo = await rechazoPorTelefono(turno, body.telefono);
        if (rechazo) return rechazo;
        const { nuevaFecha } = body;
        if (!nuevaFecha) {
          return NextResponse.json({ error: 'Faltó la nueva fecha' }, { status: 400 });
        }
        const inicio = new Date(nuevaFecha);
        if (Number.isNaN(inicio.getTime())) {
          return NextResponse.json({ error: 'La fecha elegida no es válida' }, { status: 400 });
        }
        if (inicio.getTime() < new Date().getTime() - 60000) {
          return NextResponse.json({ error: 'Elegí una fecha y hora futuras' }, { status: 400 });
        }
        // Lock por hueco + revalidación dentro de la transacción: dos personas
        // reagendando al mismo horario no pueden pisarse.
        const duracion = Number(turno.duracionOverride) || Number(turno.servicio?.duracion) || 30;
        // El detalle no se devuelve: nombra al cliente del otro turno y el link es público.
        const errores = await validarTurno({
          negocioId: turno.negocioId,
          inicio,
          duracion,
          profesionalId: turno.profesionalId,
          ignorarTurnoId: turno.id,
        });
        if (errores.length > 0) {
          return NextResponse.json({ error: 'Ese horario no está disponible. Elegí otro.' }, { status: 409 });
        }
        const inicioDelDia = new Date(inicio);
        inicioDelDia.setHours(0, 0, 0, 0);
        const finDelDia = new Date(inicio);
        finDelDia.setHours(23, 59, 59, 999);

        try {
          await prisma.$transaction(async (tx) => {
            await bloquearDia(tx, turno.negocioId, inicio);

            const otros = await tx.turno.findMany({
              where: {
                negocioId: turno.negocioId,
                id: { not: turno.id },
                fecha: { gte: inicioDelDia, lte: finDelDia },
                estado: { not: 'CANCELADO' },
              },
              select: {
                fecha: true,
                duracionOverride: true,
                servicio: { select: { duracion: true } },
              },
            });

            const ini = inicio.getTime();
            const fin = ini + duracion * 60000;
            for (const t of otros) {
              const tIni = new Date(t.fecha).getTime();
              const tFin =
                tIni +
                (Number(t.duracionOverride) || Number(t.servicio?.duracion) || 0) * 60000;
              if (ini < tFin && fin > tIni) throw new Error('SLOT_OCUPADO');
            }

            await tx.turno.update({
              where: { id: turno.id },
              data: {
                fecha: inicio,
                confirmado: false,
                confirmadoEn: null,
                recordatorioEnviadoEn: null,
              },
            });
          });
        } catch (error) {
          if (error.message === 'SLOT_OCUPADO') {
            return NextResponse.json({ error: 'Ese horario ya está ocupado. Elegí otro.' }, { status: 409 });
          }
          throw error;
        }

        return NextResponse.json({ ok: true, accion: 'reagendar', nuevaFecha: inicio.toISOString() });
      }

      return NextResponse.json({ error: 'Etapa no válida' }, { status: 400 });
    }

    return NextResponse.json({ error: 'Acción no válida' }, { status: 400 });
  } catch (error) {
    console.error('[confirmar/[token]]', error);
    return NextResponse.json({ error: 'Error al procesar el turno' }, { status: 500 });
  }
}