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

    // 1) Si el cliente tiene cuenta vinculada a este negocio, usarla directamente
    let cliente = null;
    if (usuario?.tipo === TIPOS.CLIENTE) {
      cliente = await prisma.cliente.findUnique({
        where: { negocioId_usuarioId: { negocioId: negocio.id, usuarioId: usuario.id } },
      });
    }

    // 2) Si no, buscar por teléfono y vincularla si corresponde
    if (!cliente) {
      const porTelefono = await prisma.cliente.findFirst({
        where: { negocioId: negocio.id, telefono: telefonoLimpio },
      });
      if (porTelefono) {
        if (usuario?.tipo === TIPOS.CLIENTE) {
          if (!porTelefono.usuarioId) {
            cliente = await prisma.cliente.update({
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
      cliente = await prisma.cliente.create({
        data: {
          negocioId: negocio.id,
          nombre: nombreLimpio,
          telefono: telefonoLimpio,
          email: usuario?.tipo === TIPOS.CLIENTE ? usuario.email : null,
          usuarioId: usuario?.tipo === TIPOS.CLIENTE ? usuario.id : null,
        },
      });
    }

    const tokenConfirmacion = crypto.randomBytes(8).toString('hex');
    const turno = await prisma.turno.create({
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
    console.error('publico/reservar error', error);
    return NextResponse.json({ error: 'Error al reservar el turno' }, { status: 500 });
  }
}