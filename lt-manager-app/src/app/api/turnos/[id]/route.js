import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';
import { validarTurno, ESTADOS_TURNO } from '@/lib/turnos';
import { bloquearDia } from '@/lib/agenda';
import { parseConfig } from '@/lib/negocioConfig';
import { generarOfertaCancelacion, revertirOfertaCancelacion } from '@/lib/jobs';

// PATCH /api/turnos/[id] — cambiar estado y/o reprogramar día, hora, cliente, servicio, profesional
export async function PATCH(request, { params }) {
  const base = await exigirModulo('turnos');
  if (base instanceof Response) return base;
  const negocio = base.negocio;
  try {
    const { id } = await params;
    const body = await request.json();
    const { estado, fecha, clienteId, servicioId, duracionOverride, profesionalId, moverSerie, confirmado, senia, seniaMetodo, recordatorioEnviado, checkinAt } = body;

    const turno = await prisma.turno.findFirst({
      where: { id: Number(id), negocioId: negocio.id },
      include: { servicio: true },
    });
    if (!turno) return NextResponse.json({ error: 'Turno no encontrado' }, { status: 404 });

    const data = {};
    if (estado) {
      // Whitelist: un estado inventado rompe los filtros, reportes y displays.
      if (!ESTADOS_TURNO.includes(estado)) {
        return NextResponse.json({ error: 'Estado de turno inválido' }, { status: 400 });
      }
      data.estado = estado;
    }
    if (confirmado !== undefined) {
      data.confirmado = !!confirmado;
      data.confirmadoEn = confirmado ? new Date() : null;
    }
    if (senia !== undefined) {
      const s = Math.max(0, Number(senia) || 0);
      data.senia = s;
      if (s === 0) data.seniaMetodo = null;
      else if (seniaMetodo !== undefined) data.seniaMetodo = String(seniaMetodo);
    } else if (seniaMetodo !== undefined) {
      data.seniaMetodo = seniaMetodo || null;
    }
    if (recordatorioEnviado) data.recordatorioEnviadoEn = new Date();
    if (checkinAt !== undefined) {
      data.checkinAt = checkinAt === true ? new Date() : checkinAt ? new Date(checkinAt) : null;
    }

    // Nuevo profesional (si se indica)
    let nProfesionalId = profesionalId !== undefined ? Number(profesionalId) : turno.profesionalId;
    if (profesionalId !== undefined) {
      const miembro = await prisma.miembro.findFirst({
        where: { id: nProfesionalId || -1, negocioId: negocio.id, activo: true },
      });
      if (nProfesionalId && !miembro) {
        return NextResponse.json({ error: 'El profesional no pertenece a este negocio o está desactivado' }, { status: 400 });
      }
      data.profesionalId = nProfesionalId || null;
    }

    // Mover toda una serie de turnos recurrentes
    if (moverSerie && turno.serieId && fecha) {
      const deltaMs = new Date(fecha).getTime() - turno.fecha.getTime();
      const serie = await prisma.turno.findMany({
        where: { serieId: turno.serieId, negocioId: negocio.id },
        include: { servicio: true },
      });

      // Resolver y validar cliente/servicio/duración comunes de la serie (si se indican)
      let nClienteId = clienteId != null ? Number(clienteId) : turno.clienteId;
      let nServicioId = servicioId != null ? Number(servicioId) : turno.servicioId;
      let aServicio = turno.servicio;
      if (nServicioId !== turno.servicioId) {
        aServicio = await prisma.servicio.findFirst({ where: { id: nServicioId, negocioId: negocio.id } });
        if (!aServicio) {
          return NextResponse.json({ error: 'El servicio no pertenece a este negocio' }, { status: 400 });
        }
      }
      if (nClienteId !== turno.clienteId) {
        const clNuevo = await prisma.cliente.findFirst({ where: { id: nClienteId, negocioId: negocio.id } });
        if (!clNuevo) {
          return NextResponse.json({ error: 'El cliente no pertenece a este negocio' }, { status: 400 });
        }
      }

      // Campos a aplicar a TODOS los turnos de la serie (no solo la fecha)
      const dataComun = {};
      if (estado) dataComun.estado = estado;
      if (clienteId != null) dataComun.clienteId = nClienteId;
      if (servicioId != null) dataComun.servicioId = nServicioId;
      if (duracionOverride != null) dataComun.duracionOverride = Number(duracionOverride);

      const nuevos = [];
      for (const t of serie) {
        const f = new Date(new Date(t.fecha).getTime() + deltaMs);
        const nProf = profesionalId !== undefined ? nProfesionalId : t.profesionalId;
        const duracionE = t.duracionOverride || aServicio?.duracion || t.servicio?.duracion || 0;
        const errores = await validarTurno({
          negocioId: negocio.id,
          inicio: f,
          duracion: duracionE,
          profesionalId: nProf,
          ignorarTurnoId: t.id,
        });
        if (errores.length > 0) {
          return NextResponse.json(
            { error: `No se pudo mover toda la serie. ${t.cliente?.nombre || 'Un turno'} el ${f.toLocaleDateString('es-AR')}: ${errores.join(' ')}` },
            { status: 409 }
          );
        }
        nuevos.push({ id: t.id, fecha: f, dataComun });
      }
      await prisma.$transaction(
        nuevos.map((n) => prisma.turno.update({ where: { id: n.id }, data: { ...n.dataComun, fecha: n.fecha } }))
      );
      return NextResponse.json({ ok: true, movidos: nuevos.length });
    }

    let validarCambio = null;
    if (fecha) {
      // Cliente, servicio y duración finales después de la reprogramación
      let nClienteId = clienteId != null ? Number(clienteId) : turno.clienteId;
      let nServicioId = servicioId != null ? Number(servicioId) : turno.servicioId;
      let nDuracion = duracionOverride != null ? Number(duracionOverride) : turno.duracionOverride;
      let servicioFinal = turno.servicio;

      if (nServicioId !== turno.servicioId) {
        servicioFinal = await prisma.servicio.findFirst({
          where: { id: nServicioId, negocioId: negocio.id },
        });
        if (!servicioFinal) {
          return NextResponse.json({ error: 'El servicio no pertenece a este negocio' }, { status: 400 });
        }
        if (duracionOverride == null) nDuracion = null;
      }
      if (nClienteId !== turno.clienteId) {
        const clienteNuevo = await prisma.cliente.findFirst({
          where: { id: nClienteId, negocioId: negocio.id },
        });
        if (!clienteNuevo) {
          return NextResponse.json({ error: 'El cliente no pertenece a este negocio' }, { status: 400 });
        }
      }

      const duracionEfectiva = nDuracion || servicioFinal?.duracion || 0;
      validarCambio = () =>
        validarTurno({
          negocioId: negocio.id,
          inicio: new Date(fecha),
          duracion: duracionEfectiva,
          profesionalId: nProfesionalId,
          ignorarTurnoId: turno.id,
        });

      data.fecha = new Date(fecha);
      if (clienteId != null) data.clienteId = nClienteId;
      if (servicioId != null) data.servicioId = nServicioId;
      if (duracionOverride != null) data.duracionOverride = nDuracion;
    }

    const guardar = (tx) =>
      tx.turno.update({
        where: { id: turno.id },
        data,
        include: { cliente: true, servicio: true, profesional: true },
      });

    let actualizado;
    if (validarCambio) {
      // Se valida y se guarda con el día bloqueado, para que nadie ocupe el hueco en el medio.
      const r = await prisma.$transaction(
        async (tx) => {
          await bloquearDia(tx, negocio.id, new Date(fecha));
          const errores = await validarCambio();
          return errores.length ? { errores } : { turno: await guardar(tx) };
        },
        { timeout: 15000 }
      );
      if (r.errores) return NextResponse.json({ error: r.errores.join(' ') }, { status: 409 });
      actualizado = r.turno;
    } else {
      actualizado = await guardar(prisma);
    }

    // Cuando se cancela un turno, ofrecer el hueco al primero de la lista de espera.
    if (data.estado === 'CANCELADO') {
      const config = parseConfig(negocio.config);
      try {
        const oferta = await generarOfertaCancelacion(negocio, actualizado, config);
        if (oferta.generado) {
          console.log(`Waitlist: turno ${turno.id} cancelado, oferta generada para ${oferta.cliente}`);
        }
      } catch (error) {
        console.error('Error al ofertar el hueco cancelado:', error);
      }
    }

    if (turno.estado === 'CANCELADO' && data.estado === 'PENDIENTE') {
      await revertirOfertaCancelacion(negocio, turno).catch((error) => console.error('Error al revertir la oferta del hueco:', error));
    }

    return NextResponse.json(actualizado);
  } catch (error) {
    console.error('[turnos/[id]]', error);
    return NextResponse.json({ error: 'Error al actualizar turno' }, { status: 500 });
  }
}

// DELETE /api/turnos/[id] — cancelar/eliminar turno
export async function DELETE(request, { params }) {
  const base = await exigirModulo('turnos');
  if (base instanceof Response) return base;
  const negocio = base.negocio;
  try {
    const { id } = await params;
    await prisma.turno.deleteMany({ where: { id: Number(id), negocioId: negocio.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[turnos/[id]]', error);
    return NextResponse.json({ error: 'Error al eliminar turno' }, { status: 500 });
  }
}
