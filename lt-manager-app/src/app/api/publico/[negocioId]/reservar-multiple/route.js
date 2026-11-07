import { NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { getUsuario } from '@/lib/auth';
import { TIPOS } from '@/lib/permisos';
import { ipDe, claveDe, excedido, respuestaLimite, HORA } from '@/lib/rateLimit';
import { negocioPublico } from '@/lib/reservasPublicas';
import { validarSeleccion, duracionTotal, encadenar, MOTIVO_SELECCION } from '@/lib/reservaMultiple';

function normalizarTelefono(tel) {
  return String(tel || '').replace(/\D/g, '');
}

// POST /api/publico/[negocioId]/reservar-multiple
// body: { servicios: [ids], fecha: 'YYYY-MM-DD', hora: 'HH:MM', nombre, telefono }
//
// Crea un turno por servicio, encadenados desde la hora elegida. Todo ocurre en
// una transacción: si un tramo choca, no se crea ninguno.
export async function POST(request, { params }) {
  const { negocioId } = await params;

  const limite = await excedido(
    [
      { clave: claveDe('reservar:ip', ipDe(request), HORA), limite: 30 },
      { clave: claveDe('reservar:ipneg', `${ipDe(request)}:${negocioId}`, HORA), limite: 10 },
    ],
    { ventanaMs: HORA }
  );
  if (limite) {
    return respuestaLimite(limite, 'Demasiadas reservas seguidas. Esperá un momento y probá de nuevo.');
  }

  try {
    const body = await request.json();
    const { fecha, hora, nombre, telefono } = body;
    const ids = Array.isArray(body.servicios) ? body.servicios.map(Number) : [];

    const nombreLimpio = String(nombre || '').trim();
    const telefonoLimpio = normalizarTelefono(telefono);
    if (nombreLimpio.length < 2) {
      return NextResponse.json({ error: 'Ingresá tu nombre' }, { status: 400 });
    }
    if (telefonoLimpio.length < 6) {
      return NextResponse.json({ error: 'Ingresá un teléfono válido' }, { status: 400 });
    }

    const negocio = await negocioPublico(negocioId);
    if (!negocio) {
      return NextResponse.json({ error: 'Negocio no encontrado o sin reservas online' }, { status: 404 });
    }

    const servicios = await prisma.servicio.findMany({
      where: { negocioId: negocio.id, id: { in: ids } },
    });
    const porId = new Map(servicios.map((s) => [s.id, s]));
    const seleccion = ids.map((id) => porId.get(id)).filter(Boolean);

    const validacion = validarSeleccion(seleccion);
    if (!validacion.ok) {
      return NextResponse.json({ error: MOTIVO_SELECCION[validacion.motivo] }, { status: 400 });
    }

    const inicio = new Date(`${fecha}T${hora}:00`);
    if (Number.isNaN(inicio.getTime()) || inicio.getTime() < Date.now() - 60000) {
      return NextResponse.json({ error: 'La fecha u hora elegida no es válida' }, { status: 400 });
    }

    const tramos = encadenar(inicio, seleccion);
    const usuario = await getUsuario();

    const turnos = await prisma.$transaction(async (tx) => {
      // Cliente: cuenta vinculada, ficha por teléfono o ficha nueva.
      let cliente = null;
      if (usuario?.tipo === TIPOS.CLIENTE) {
        cliente = await tx.cliente.findUnique({
          where: { negocioId_usuarioId: { negocioId: negocio.id, usuarioId: usuario.id } },
        });
      }
      if (!cliente) {
        cliente = await tx.cliente.findFirst({
          where: { negocioId: negocio.id, telefono: telefonoLimpio },
        });
      }
      if (!cliente) {
        cliente = await tx.cliente.create({
          data: { negocioId: negocio.id, nombre: nombreLimpio, telefono: telefonoLimpio },
        });
      }

      // Serializa por negocio + minuto de inicio: dos reservas iguales no se pisan.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${negocio.id}::int, ${Math.floor(
        inicio.getTime() / 1000
      )}::int)`;

      const diaInicio = new Date(inicio);
      diaInicio.setHours(0, 0, 0, 0);
      const diaFin = new Date(inicio);
      diaFin.setHours(23, 59, 59, 999);

      const ocupados = await tx.turno.findMany({
        where: {
          negocioId: negocio.id,
          fecha: { gte: diaInicio, lte: diaFin },
          estado: { not: 'CANCELADO' },
        },
        select: { fecha: true, duracionOverride: true, servicio: { select: { duracion: true } } },
      });

      for (const tramo of tramos) {
        const desde = tramo.inicio.getTime();
        const hasta = tramo.fin.getTime();
        for (const t of ocupados) {
          const tIni = new Date(t.fecha).getTime();
          const tFin =
            tIni + (Number(t.duracionOverride) || Number(t.servicio?.duracion) || 0) * 60000;
          if (desde < tFin && hasta > tIni) throw new Error('SLOT_OCUPADO');
        }
      }

      const creados = [];
      for (const tramo of tramos) {
        creados.push(
          await tx.turno.create({
            data: {
              negocioId: negocio.id,
              clienteId: cliente.id,
              servicioId: tramo.servicioId,
              fecha: tramo.inicio,
              estado: 'PENDIENTE',
              origen: 'WEB',
              tokenConfirmacion: crypto.randomBytes(8).toString('hex'),
            },
          })
        );
      }
      return creados;
    });

    try {
      await prisma.notificacion.create({
        data: {
          negocioId: negocio.id,
          tipo: 'TURNO_NUEVO',
          titulo: `Reserva con ${turnos.length} servicios`,
          cuerpo: `${inicio.toLocaleDateString('es-AR')} · ${hora} · ${nombreLimpio}`,
        },
      });
    } catch (error) {
      console.error('No se pudo crear la notificación de reserva múltiple:', error);
    }

    return NextResponse.json(
      {
        ok: true,
        turnos: turnos.map((t) => ({
          id: t.id,
          servicioId: t.servicioId,
          fecha: t.fecha,
          tokenConfirmacion: t.tokenConfirmacion,
        })),
        duracionTotal: duracionTotal(seleccion),
      },
      { status: 201 }
    );
  } catch (error) {
    if (error?.message === 'SLOT_OCUPADO') {
      return NextResponse.json(
        { error: 'Uno de los horarios ya no está disponible. Elegí otra hora.' },
        { status: 409 }
      );
    }
    console.error('publico/reservar-multiple error', error);
    return NextResponse.json({ error: 'Error al reservar los turnos' }, { status: 500 });
  }
}
