import { NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { getUsuario } from '@/lib/auth';
import { obtenerSlotsLibres } from '@/lib/agenda';
import { TIPOS } from '@/lib/permisos';
import { ipDe, claveDe, excedido, respuestaLimite, HORA } from '@/lib/rateLimit';
import { negocioPublico } from '@/lib/reservasPublicas';

function normalizarTelefono(tel) {
  return String(tel || '').replace(/\D/g, '');
}

function normalizarNombre(n) {
  return String(n || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// ¿Puede una cuenta vincularse una ficha existente que no tiene usuario?
// Conocer el teléfono no alcanza para quedarse con la historia de alguien:
// hace falta que coincida el email de la ficha con la cuenta, o el nombre de
// la ficha con el que está reservando ahora / el del registro.
function fichaReclamable(ficha, usuario, nombreReserva) {
  if (ficha.email && ficha.email === usuario.email) return true;
  const n1 = normalizarNombre(nombreReserva);
  const n2 = normalizarNombre(usuario.nombre);
  const nFicha = normalizarNombre(ficha.nombre);
  return (!!n1 && nFicha === n1) || (!!n2 && nFicha === n2);
}

// POST /api/publico/[negocioId]/reservar
// body: { servicioId, fecha: YYYY-MM-DD, hora: HH:MM, nombre, telefono }
// Crea/vincula la ficha Cliente del negocio (por teléfono). Si el visitante está
// logueado como CLIENTE, la reserva queda asociada a su cuenta.
export async function POST(request, { params }) {
  const { negocioId } = await params;
  // Anti-abuso: un mismo IP no puede martillar reservas sin parar (ventana de
  // 1 hora, tope más holgado por IP suelta y más corto por IP + negocio).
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
    const { servicioId, fecha, hora, nombre, telefono, senia, seniaMetodo, respuestas } = body;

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

    // Cuestionario pre-turno (formulario activo del negocio)
    const formActivo = await prisma.formulario.findFirst({
      where: { negocioId: negocio.id, activo: true },
      select: { id: true, preguntas: { orderBy: { id: 'asc' } } },
    });
    let respuestasValidas = [];
    if (formActivo) {
      const mapa = new Map();
      for (const p of formActivo.preguntas) {
        mapa.set(String(p.id), p);
      }
      let preguntasRespondidas = new Set();
      const enviadas = Array.isArray(respuestas) ? respuestas : [];
      for (const r of enviadas) {
        const pregunta = mapa.get(String(r?.preguntaId));
        if (!pregunta) continue;
        const valor = String(r?.valor ?? '').trim();
        if (pregunta.tipo === 'SELECT') {
          const opciones = JSON.parse(pregunta.opciones || '[]');
          if (valor && !opciones.includes(valor)) {
            return NextResponse.json({ error: `La opción elegida no es válida para "${pregunta.texto}"` }, { status: 400 });
          }
        }
        if (valor) {
          respuestasValidas.push({ preguntaId: pregunta.id, valor });
          preguntasRespondidas.add(String(pregunta.id));
        }
      }
      for (const p of formActivo.preguntas) {
        if (p.obligatoria && !preguntasRespondidas.has(String(p.id))) {
          return NextResponse.json({ error: `Completá la pregunta: ${p.texto}` }, { status: 400 });
        }
      }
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

      // 2) Si no, buscar por teléfono. Una ficha sin dueño solo se reclama si
      //    coincide el email o el nombre normalizado: con el teléfono solo no
      //    alcanza para quedarse con la historia de otra persona.
      if (!cliente) {
        const porTelefono = await tx.cliente.findFirst({
          where: { negocioId: negocio.id, telefono: telefonoLimpio },
        });
        if (porTelefono) {
          if (usuario?.tipo === TIPOS.CLIENTE) {
            if (porTelefono.usuarioId === usuario.id) {
              cliente = porTelefono;
            } else if (!porTelefono.usuarioId && fichaReclamable(porTelefono, usuario, nombreLimpio)) {
              // Se vincula sin pisar el nombre guardado de la ficha.
              cliente = await tx.cliente.update({
                where: { id: porTelefono.id },
                data: { email: usuario.email, usuarioId: usuario.id },
              });
            }
            // vinculada a otra cuenta o no reclamable → se crea una ficha nueva abajo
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

      // 4) Re-chequeo fino de colisión dentro de la transacción.
      //    READ COMMITTED no ve los turnos de transacciones en curso, así que
      //    el advisory lock serializa a los que piden el MISMO hueco a la vez:
      //    el segundo espera y acá ve el turno del primero.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${negocio.id}::int, ${Math.floor(inicio.getTime() / 1000)}::int)`;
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
      const nuevoTurno = await tx.turno.create({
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

      // 6) Guardar respuestas del cuestionario ligadas al turno
      if (respuestasValidas.length > 0) {
        await tx.reservaRespuesta.createMany({
          data: respuestasValidas.map((r) => ({
            valor: r.valor,
            turnoId: nuevoTurno.id,
            preguntaId: r.preguntaId,
          })),
        });
      }

      return nuevoTurno;
    });

    // Aviso in-app para el negocio (best-effort: no debe romper la reserva).
    try {
      const cuando = new Date(turno.fecha);
      await prisma.notificacion.create({
        data: {
          negocioId: negocio.id,
          tipo: 'TURNO_NUEVO',
          titulo: 'Nueva reserva online',
          cuerpo: `${cuando.toLocaleDateString('es-AR')} · ${cuando.toLocaleTimeString('es-AR', {
            hour: '2-digit',
            minute: '2-digit',
          })}`,
        },
      });
    } catch (error) {
      console.error('No se pudo crear la notificación de reserva:', error);
    }

    return NextResponse.json(
      {
        ok: true,
        turnoId: turno.id,
        // El token vive en la fila del turno: antes se referenciaba una
        // variable que solo existía dentro de la transacción (ReferenceError →
        // 500 después de crear el turno).
        tokenConfirmacion: turno.tokenConfirmacion,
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