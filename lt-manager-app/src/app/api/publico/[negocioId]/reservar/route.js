import { NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { getUsuario } from '@/lib/auth';
import { obtenerSlotsLibres } from '@/lib/agenda';
import { TIPOS } from '@/lib/permisos';

async function negocioPublico(id) {
  return prisma.negocio.findFirst({ where: { id: Number(id), publico: true } });
}

function normalizarTelefono(tel) {
  return String(tel || '').replace(/\D/g, '');
}

// POST /api/publico/[negocioId]/reservar
// body: { servicioId, fecha: YYYY-MM-DD, hora: HH:MM, nombre, telefono }
// Crea/vincula la ficha Cliente del negocio (por teléfono). Si el visitante está
// logueado como CLIENTE, la reserva queda asociada a su cuenta.
export async function POST(request, { params }) {
  try {
    const { negocioId } = await params;
    const body = await request.json();
    const { servicioId, fecha, hora, nombre, telefono, senia, seniaMetodo } = body;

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

    // Revalida que la hora siga libre en el servidor (nunca confiar en el cliente)
    const slots = await obtenerSlotsLibres({ negocioId: negocio.id, servicioId, fecha });
    if (!slots.includes(String(hora))) {
      return NextResponse.json({ error: 'Esa hora ya no está disponible. Elegí otra.' }, { status: 409 });
    }

    const serv = await prisma.servicio.findFirst({
      where: { id: Number(servicioId), negocioId: negocio.id },
    });
    if (!serv) {
      return NextResponse.json({ error: 'El servicio elegido no existe' }, { status: 400 });
    }

    const seniaNum = Math.max(0, Number(senia) || 0);
    const precioServicio = Number(serv.precio) || 0;
    if (seniaNum > 0 && seniaNum >= precioServicio) {
      return NextResponse.json({ error: 'La seña no puede ser igual o mayor al precio del servicio' }, { status: 400 });
    }

    const inicio = new Date(`${fecha}T${hora}:00`);
    if (Number.isNaN(inicio.getTime()) || inicio.getTime() < Date.now() - 60000) {
      return NextResponse.json({ error: 'La fecha u hora elegida no es válida' }, { status: 400 });
    }

    const usuario = await getUsuario();

    // Alta y re-validación atómica: la disponibilidad se verifica de nuevo DENTRO
    // de la transacción, justo antes del create, para evitar dobles reservas
    // cuando dos visitantes piden la misma hora en paralelo.
    const turno = await prisma.$transaction(async (tx) => {
      // 1) Si el cliente tiene cuenta vinculada a este negocio, usarla directamente
      let cliente = null;
      if (usuario?.tipo === TIPOS.CLIENTE) {
        cliente = await tx.cliente.findUnique({
          where: { negocioId_usuarioId: { negocioId: negocio.id, usuarioId: usuario.id } },
        });
      }

      // 2) Si no, buscar por teléfono y vincularla si corresponde
      if (!cliente) {
        const porTelefono = await tx.cliente.findFirst({
          where: { negocioId: negocio.id, telefono: telefonoLimpio },
        });
        if (porTelefono) {
          if (usuario?.tipo === TIPOS.CLIENTE) {
            if (!porTelefono.usuarioId) {
              cliente = await tx.cliente.update({
                where: { id: porTelefono.id },
                data: { nombre: nombreLimpio, telefono: telefonoLimpio, usuarioId: usuario.id },
              });
            } else if (porTelefono.usuarioId === usuario.id) {
              cliente = porTelefono;
            }
            // si está vinculada a otro usuario, se crea una ficha nueva abajo
          } else {
            cliente = porTelefono;
          }
        }
      }

      // 3) Crear la ficha nueva (anónima o para el cliente logueado)
      if (!cliente) {
        cliente = await tx.cliente.create({
          data: {
            negocioId: negocio.id,
            nombre: nombreLimpio,
            telefono: telefonoLimpio,
            email: usuario?.tipo === TIPOS.CLIENTE ? usuario.email : null,
            usuarioId: usuario?.tipo === TIPOS.CLIENTE ? usuario.id : null,
          },
        });
      }

      // 4) Re-chequeo fino de colisión dentro de la transacción
      const duracionMin = Number(serv.duracion) || 30;
      const inicioTs = inicio.getTime();
      const finTs = inicioTs + duracionMin * 60000;
      const [inicioDia, finDia] = [new Date(`${fecha}T00:00:00`), new Date(`${fecha}T23:59:59`)];
      const turnosDelDia = await tx.turno.findMany({
        where: { negocioId: negocio.id, fecha: { gte: inicioDia, lte: finDia } },
        select: { fecha: true, duracionOverride: true, servicio: { select: { duracion: true } } },
      });
      for (const t of turnosDelDia) {
        const tIni = t.fecha.getTime();
        const tFin = tIni + (Number(t.duracionOverride) || Number(t.servicio?.duracion) || 0) * 60000;
        if (inicioTs < tFin && finTs > tIni) {
          throw new Error('SLOT_OCUPADO');
        }
      }

      // 5) Crear el turno
      const tokenConfirmacion = crypto.randomBytes(8).toString('hex');
      return tx.turno.create({
        data: {
          negocioId: negocio.id,
          clienteId: cliente.id,
          servicioId: Number(servicioId),
          fecha: inicio,
          estado: 'PENDIENTE',
          origen: 'WEB',
          tokenConfirmacion,
          senia: seniaNum,
          seniaMetodo: seniaNum > 0 ? String(seniaMetodo || 'EFECTIVO') : null,
        },
      });
    });

    return NextResponse.json(
      {
        ok: true,
        turnoId: turno.id,
        tokenConfirmacion,
        vinculadoCuenta: !!usuario && usuario.tipo === TIPOS.CLIENTE,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error?.message === 'SLOT_OCUPADO') {
      return NextResponse.json({ error: 'Esa hora ya no está disponible. Elegí otra.' }, { status: 409 });
    }
    console.error('publico/reservar error', error);
    return NextResponse.json({ error: 'Error al reservar el turno' }, { status: 500 });
  }
}