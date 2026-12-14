import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';

// Une dos clientes duplicados del MISMO negocio: mueve todas las filas que
// referencian al origen hacia el destino, suma los puntos, conserva las
// notas/etiquetas del destino (concatenando etiquetas) y elimina el origen.
// Sin duplicar movimientos: las filas se reasignan, no se clonan.
function unirEtiquetas(a, b) {
  const lista = [
    ...new Set([
      ...(a || '').split(',').map((x) => x.trim()).filter(Boolean),
      ...(b || '').split(',').map((x) => x.trim()).filter(Boolean),
    ]),
  ];
  return lista.join(', ');
}

// POST /api/clientes/fusionar
export async function POST(request) {
  const ctxGuard = await exigirModulo('clientes');
  if (ctxGuard instanceof Response) return ctxGuard;
  const { usuario, negocio } = ctxGuard;

  try {
    const body = await request.json();
    const origenId = Number(body.origenId);
    const destinoId = Number(body.destinoId);
    if (!Number.isInteger(origenId) || !Number.isInteger(destinoId) || origenId === destinoId) {
      return NextResponse.json({ error: 'IDs de cliente inválidos' }, { status: 400 });
    }

    // Ambos clientes deben existir y pertenecer al negocio de la sesión
    const [origen, destino] = await Promise.all([
      prisma.cliente.findFirst({ where: { id: origenId, negocioId: negocio.id } }),
      prisma.cliente.findFirst({ where: { id: destinoId, negocioId: negocio.id } }),
    ]);
    if (!origen || !destino) {
      return NextResponse.json(
        { error: 'Alguno de los clientes no existe en este negocio' },
        { status: 404 }
      );
    }

    const modelos = [];

    await prisma.$transaction(async (tx) => {
      // 1) Filas referenciadas al origen → destino. Junto con los turnos
      //    viajan sus hijos (pagos, respuestas, paseUsos, encuestas de turno).
      const turnos = await tx.turno.updateMany({
        where: { clienteId: origenId, negocioId: negocio.id },
        data: { clienteId: destinoId },
      });
      if (turnos.count) modelos.push('Turno');
      const esperas = await tx.listaEspera.updateMany({
        where: { clienteId: origenId, negocioId: negocio.id },
        data: { clienteId: destinoId },
      });
      if (esperas.count) modelos.push('ListaEspera');
      const deudas = await tx.deuda.updateMany({
        where: { clienteId: origenId, negocioId: negocio.id },
        data: { clienteId: destinoId },
      });
      if (deudas.count) modelos.push('Deuda');
      const presupuestos = await tx.presupuesto.updateMany({
        where: { clienteId: origenId, negocioId: negocio.id },
        data: { clienteId: destinoId },
      });
      if (presupuestos.count) modelos.push('Presupuesto');

      // Mensajes: se mueven solo los que no colisionan con el @@unique
      // [negocioId, tipo, turnoId] del destino; el resto se descarta
      // (cae por cascade al eliminar el origen).
      const clavesDestino = new Set(
        (
          await tx.mensajeProgramado.findMany({
            where: { negocioId: negocio.id, clienteId: destinoId },
            select: { tipo: true, turnoId: true },
          })
        ).map((m) => `${m.tipo}|${m.turnoId ?? 'null'}`)
      );
      const mensajesOrigen = await tx.mensajeProgramado.findMany({
        where: { negocioId: negocio.id, clienteId: origenId },
        select: { id: true, tipo: true, turnoId: true },
      });
      let mensajesMovidos = 0;
      for (const m of mensajesOrigen) {
        const clave = `${m.tipo}|${m.turnoId ?? 'null'}`;
        if (clavesDestino.has(clave)) continue;
        await tx.mensajeProgramado.update({ where: { id: m.id }, data: { clienteId: destinoId } });
        mensajesMovidos += 1;
      }
      if (mensajesMovidos) modelos.push('MensajeProgramado');

      const movimientos = await tx.movimientoPuntos.updateMany({
        where: { clienteId: origenId },
        data: { clienteId: destinoId },
      });
      if (movimientos.count) modelos.push('MovimientoPuntos');

      const checkIns = await tx.checkIn.updateMany({
        where: { clienteId: origenId },
        data: { clienteId: destinoId },
      });
      if (checkIns.count) modelos.push('CheckIn');

      const pases = await tx.pase.updateMany({
        where: { clienteId: origenId },
        data: { clienteId: destinoId },
      });
      if (pases.count) modelos.push('Pase');

      const encuestas = await tx.encuesta.updateMany({
        where: { clienteId: origenId },
        data: { clienteId: destinoId },
      });
      if (encuestas.count) modelos.push('Encuesta');

      // 2) Progresos de sellos: merge por tarjeta (evita violar el @@unique
      //    [clienteId, tarjetaId]); si el destino no tiene esa tarjeta, se reasigna.
      const [progOrigen, progDestino] = await Promise.all([
        tx.progresoSello.findMany({ where: { clienteId: origenId } }),
        tx.progresoSello.findMany({ where: { clienteId: destinoId } }),
      ]);
      if (progOrigen.length) {
        for (const po of progOrigen) {
          const pd = progDestino.find((x) => x.tarjetaId === po.tarjetaId);
          if (pd) {
            await tx.progresoSello.update({
              where: { clienteId_tarjetaId: { clienteId: destinoId, tarjetaId: po.tarjetaId } },
              data: {
                sellosActuales: pd.sellosActuales + po.sellosActuales,
                completadas: pd.completadas + po.completadas,
              },
            });
          } else {
            await tx.progresoSello.update({ where: { id: po.id }, data: { clienteId: destinoId } });
          }
        }
        modelos.push('ProgresoSello');
      }

      // 3) Consolidar el destino: sumar puntos y conservar datos de contacto.
      //    Notas/etiquetas del destino se quedan; etiquetas se concatenan y
      //    se completa lo vacío (teléfono, cuenta vinculada) si solo lo tenía el origen.
      const datos = {
        puntos: (destino.puntos || 0) + (origen.puntos || 0),
        etiquetas: unirEtiquetas(destino.etiquetas, origen.etiquetas),
      };
      if (!destino.notas && origen.notas) datos.notas = origen.notas;
      if (!destino.telefono && origen.telefono) datos.telefono = origen.telefono;
      if (!destino.email && origen.email) datos.email = origen.email;
      if (!destino.dni && origen.dni) datos.dni = origen.dni;
      if (!destino.usuarioId && origen.usuarioId) {
        // La cuenta vinculada es @@unique por negocio: desvinculamos primero
        // del origen para no chocar antes de eliminarlo.
        await tx.cliente.update({ where: { id: origenId }, data: { usuarioId: null } });
        datos.usuarioId = origen.usuarioId;
      }
      await tx.cliente.update({ where: { id: destinoId }, data: datos });

      // 4) Auditoría de la acción sensible.
      await tx.auditoria.create({
        data: {
          accion: 'FUSION_CLIENTES',
          detalle: `#${origenId} (${origen.nombre}) → #${destinoId} (${destino.nombre})`,
          negocioId: negocio.id,
          usuarioId: usuario.id,
        },
      });

      // 5) Eliminar el origen (ya sin referencias).
      await tx.cliente.delete({ where: { id: origenId } });
    });

    return NextResponse.json({ ok: true, origenId, destinoId, modelos });
  } catch (error) {
    console.error('[clientes/fusionar]', error);
    return NextResponse.json({ error: 'No se pudieron fusionar los clientes' }, { status: 500 });
  }
}