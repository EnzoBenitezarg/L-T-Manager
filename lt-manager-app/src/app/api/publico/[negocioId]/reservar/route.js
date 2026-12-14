import { NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { getUsuario } from '@/lib/auth';
import { bloquearDia, cargarAgenda, libresEnFecha, serviciosPedidos, duracionDe, turnosDeFecha } from '@/lib/agenda';
import { repartir, montoSenia } from '@/lib/disponibilidad';
import { validarSeleccion, encadenar, MOTIVO_SELECCION } from '@/lib/reservaMultiple';
import { TIPOS } from '@/lib/permisos';
import { ipDe, claveDe, excedido, respuestaLimite, HORA } from '@/lib/rateLimit';
import { negocioPublico } from '@/lib/reservasPublicas';

const METODOS_SENIA = ['EFECTIVO', 'TRANSFERENCIA', 'MERCADO_PAGO', 'TARJETA', 'OTRO'];

function normalizarTelefono(tel) {
  return String(tel || '').replace(/\D/g, '');
}

function normalizarNombre(n) {
  return String(n || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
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

async function fichaDelCliente(tx, { negocioId, usuario, nombre, telefono }) {
  // 1) Cuenta de cliente vinculada a este negocio
  if (usuario?.tipo === TIPOS.CLIENTE) {
    const vinculada = await tx.cliente.findUnique({
      where: { negocioId_usuarioId: { negocioId, usuarioId: usuario.id } },
    });
    if (vinculada) return vinculada;
  }
  // 2) Ficha por teléfono. Una ficha sin dueño solo se reclama si coincide el
  //    email o el nombre normalizado.
  const porTelefono = await tx.cliente.findFirst({ where: { negocioId, telefono } });
  if (porTelefono) {
    if (usuario?.tipo !== TIPOS.CLIENTE) return porTelefono;
    if (porTelefono.usuarioId === usuario.id) return porTelefono;
    if (!porTelefono.usuarioId && fichaReclamable(porTelefono, usuario, nombre)) {
      // Se vincula sin pisar el nombre guardado de la ficha.
      return tx.cliente.update({
        where: { id: porTelefono.id },
        data: { email: usuario.email, usuarioId: usuario.id },
      });
    }
  }
  // 3) Ficha nueva (anónima o para el cliente logueado)
  const esCliente = usuario?.tipo === TIPOS.CLIENTE;
  return tx.cliente.create({
    data: {
      negocioId,
      nombre,
      telefono,
      email: esCliente ? usuario.email : null,
      usuarioId: esCliente ? usuario.id : null,
    },
  });
}

// POST /api/publico/[negocioId]/reservar
// body: { servicios: [ids] | servicioId, fecha: YYYY-MM-DD, hora: HH:MM, nombre, telefono,
//         profesionalId?, conSenia?, seniaMetodo?, respuestas? }
// Varios servicios se encadenan uno detrás del otro, con el mismo profesional.
// La seña la calcula el servidor con el porcentaje que puso el dueño.
export async function POST(request, { params }) {
  const { negocioId } = await params;
  // Anti-abuso: un mismo IP no puede martillar reservas sin parar.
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
    const { fecha, hora, nombre, telefono, respuestas } = body;
    const ids = Array.isArray(body.servicios) ? body.servicios : [body.servicioId];
    const profesionalPedido = body.profesionalId ? Number(body.profesionalId) : null;

    const nombreLimpio = String(nombre || '').trim().slice(0, 80);
    const telefonoLimpio = normalizarTelefono(telefono);
    if (nombreLimpio.length < 2) {
      return NextResponse.json({ error: 'Ingresá tu nombre' }, { status: 400 });
    }
    if (telefonoLimpio.length < 6) {
      return NextResponse.json({ error: 'Ingresá un teléfono válido' }, { status: 400 });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fecha)) || !/^\d{2}:\d{2}$/.test(String(hora))) {
      return NextResponse.json({ error: 'La fecha u hora elegida no es válida' }, { status: 400 });
    }

    const negocio = await negocioPublico(negocioId);
    if (!negocio) {
      return NextResponse.json({ error: 'Negocio no encontrado o sin reservas online' }, { status: 404 });
    }

    const servicios = await serviciosPedidos(prisma, negocio.id, ids);
    if (servicios.length !== ids.length) {
      return NextResponse.json({ error: 'El servicio elegido no existe' }, { status: 400 });
    }
    const seleccion = validarSeleccion(servicios);
    if (!seleccion.ok) {
      return NextResponse.json({ error: MOTIVO_SELECCION[seleccion.motivo] }, { status: 400 });
    }

    const inicio = new Date(`${fecha}T${hora}:00`);
    if (Number.isNaN(inicio.getTime())) {
      return NextResponse.json({ error: 'La fecha u hora elegida no es válida' }, { status: 400 });
    }

    // Cuestionario previo (formulario activo del negocio)
    const formActivo = await prisma.formulario.findFirst({
      where: { negocioId: negocio.id, activo: true },
      select: { id: true, preguntas: { orderBy: { id: 'asc' } } },
    });
    const respuestasValidas = [];
    if (formActivo) {
      const mapa = new Map(formActivo.preguntas.map((p) => [String(p.id), p]));
      const respondidas = new Set();
      for (const r of Array.isArray(respuestas) ? respuestas : []) {
        const pregunta = mapa.get(String(r?.preguntaId));
        if (!pregunta) continue;
        const valor = String(r?.valor ?? '').trim().slice(0, 500);
        if (pregunta.tipo === 'SELECT' && valor && !JSON.parse(pregunta.opciones || '[]').includes(valor)) {
          return NextResponse.json({ error: `La opción elegida no es válida para "${pregunta.texto}"` }, { status: 400 });
        }
        if (valor) {
          respuestasValidas.push({ preguntaId: pregunta.id, valor });
          respondidas.add(String(pregunta.id));
        }
      }
      const falta = formActivo.preguntas.find((p) => p.obligatoria && !respondidas.has(String(p.id)));
      if (falta) {
        return NextResponse.json({ error: `Completá la pregunta: ${falta.texto}` }, { status: 400 });
      }
    }

    const usuario = await getUsuario();

    // Todo pasa dentro de la transacción y con el día bloqueado: la
    // disponibilidad se calcula de nuevo justo antes de crear, así dos personas
    // que piden la misma hora a la vez no se pisan.
    const resultado = await prisma.$transaction(async (tx) => {
      const cliente = await fichaDelCliente(tx, {
        negocioId: negocio.id,
        usuario,
        nombre: nombreLimpio,
        telefono: telefonoLimpio,
      });

      await bloquearDia(tx, negocio.id, inicio);
      const agenda = await cargarAgenda(tx, negocio.id, fecha, fecha);
      const { libres } = libresEnFecha(agenda, fecha, {
        duracion: duracionDe(servicios),
        profesionalId: profesionalPedido,
      });
      const slot = libres.find((l) => l.hora === hora);
      if (!slot) throw new Error('SLOT_OCUPADO');

      const profesionalId = slot.profesionales.length
        ? profesionalPedido || repartir(slot.profesionales, turnosDeFecha(agenda, fecha))
        : null;

      const precioTotal = servicios.reduce((acc, s) => acc + (Number(s.precio) || 0), 0);
      const senia = body.conSenia ? montoSenia(precioTotal, agenda.reglas) : 0;
      const seniaMetodo = senia > 0 ? (METODOS_SENIA.includes(body.seniaMetodo) ? body.seniaMetodo : 'TRANSFERENCIA') : null;

      const creados = [];
      for (const [i, tramo] of encadenar(inicio, servicios).entries()) {
        creados.push(
          await tx.turno.create({
            data: {
              negocioId: negocio.id,
              clienteId: cliente.id,
              servicioId: tramo.servicioId,
              profesionalId,
              fecha: tramo.inicio,
              estado: 'PENDIENTE',
              origen: 'WEB',
              tokenConfirmacion: crypto.randomBytes(8).toString('hex'),
              senia: i === 0 ? senia : 0,
              seniaMetodo: i === 0 ? seniaMetodo : null,
            },
          })
        );
      }

      if (respuestasValidas.length) {
        await tx.reservaRespuesta.createMany({
          data: respuestasValidas.map((r) => ({ valor: r.valor, turnoId: creados[0].id, preguntaId: r.preguntaId })),
        });
      }

      const profesional = agenda.miembros.find((m) => m.id === profesionalId);
      return { creados, senia, profesional: profesional ? String(profesional.usuario.nombre || '').split(' ')[0] : null };
    });

    // Aviso para el negocio (si falla, la reserva igual queda hecha).
    try {
      await prisma.notificacion.create({
        data: {
          negocioId: negocio.id,
          tipo: 'TURNO_NUEVO',
          titulo: 'Nueva reserva online',
          cuerpo: `${nombreLimpio} · ${servicios.map((s) => s.nombre).join(' + ')} · ${inicio.toLocaleDateString('es-AR')} ${hora}${
            resultado.profesional ? ` con ${resultado.profesional}` : ''
          }`,
        },
      });
    } catch (error) {
      console.error('No se pudo crear la notificación de reserva:', error);
    }

    const [primero] = resultado.creados;
    return NextResponse.json(
      {
        ok: true,
        turnoId: primero.id,
        tokenConfirmacion: primero.tokenConfirmacion,
        turnos: resultado.creados.map((t) => ({ id: t.id, servicioId: t.servicioId, fecha: t.fecha, tokenConfirmacion: t.tokenConfirmacion })),
        profesional: resultado.profesional,
        senia: resultado.senia,
        duracionTotal: duracionDe(servicios),
        vinculadoCuenta: usuario?.tipo === TIPOS.CLIENTE,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error?.message === 'SLOT_OCUPADO') {
      return NextResponse.json(
        { error: 'Alguien reservó esa hora recién. Elegí otra.', codigo: 'SLOT_OCUPADO' },
        { status: 409 }
      );
    }
    console.error('publico/reservar error', error);
    return NextResponse.json({ error: 'Error al reservar el turno' }, { status: 500 });
  }
}
