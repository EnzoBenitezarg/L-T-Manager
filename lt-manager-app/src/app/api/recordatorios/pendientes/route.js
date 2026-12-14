import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { parseConfig } from '@/lib/negocioConfig';
import { BASE_URL } from '@/lib/url';
import { horaCorta } from '@/lib/fecha';
import { limpiarTelefono, telefonoValido } from '@/lib/telefonos';

function inicioDelDia(offsetDias = 0) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (offsetDias) d.setDate(d.getDate() + offsetDias);
  return d;
}

function finDelDia(offsetDias = 0) {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  if (offsetDias) d.setDate(d.getDate() + offsetDias);
  return d;
}

function fechaLegible(fecha) {
  return new Date(fecha).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
}

// Mensaje del recordatorio con los tokens {nombre} {hora} {servicio} {negocio}
// {profesional} ya reemplazados por los valores reales del turno.
function armarMensaje(turno, negocio) {
  const nombre = turno.cliente?.nombre || 'cliente';
  const servicio = turno.servicio?.nombre || 'tu turno';
  const profesional = turno.profesional?.usuario?.nombre;
  let cuerpo = `Hola ${nombre}! Te recuerdo tu turno de ${servicio} el ${fechaLegible(turno.fecha)} a las ${horaCorta(turno.fecha)}hs en ${negocio.nombre}.`;
  if (profesional) cuerpo += `\nCon ${profesional}.`;
  if (turno.tokenConfirmacion) {
    cuerpo += `\n\n¿Podés confirmarlo? → ${BASE_URL}/confirmar/${turno.tokenConfirmacion}`;
  }
  return cuerpo;
}

function linkWhatsApp(tel, cuerpo) {
  const solo = limpiarTelefono(tel);
  if (!solo) return null;
  return `https://wa.me/${solo}?text=${encodeURIComponent(cuerpo)}`;
}

// GET /api/recordatorios/pendientes — turnos por avisar dentro de la ventana configurada,
// sin que se haya enviado el aviso todavía. Con ?dia=manana arma la cola de MAÑANA.
export async function GET(request) {
  const ctxGuard = await exigirModulo('dashboard');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const { searchParams } = new URL(request.url);

    // Cola de recordatorios de mañana: turnos PENDIENTE del día siguiente que todavía no
    // tienen un MensajeProgramado RECORDATORIO. Se crea el mensaje (idempotente) y se deja
    // listo el link wa.me para despachar con un clic. Los clientes sin teléfono válido se
    // listan aparte (sin id) para el anexo de la cola.
    if (searchParams.get('dia') === 'manana') {
      const turnos = await prisma.turno.findMany({
        where: {
          negocioId: negocio.id,
          estado: 'PENDIENTE',
          fecha: { gte: inicioDelDia(1), lte: finDelDia(1) },
          mensajes: { none: { tipo: 'RECORDATORIO' } },
        },
        orderBy: { fecha: 'asc' },
        include: {
          cliente: true,
          servicio: true,
          profesional: { include: { usuario: { select: { nombre: true } } } },
        },
      });

      const items = [];
      for (const t of turnos) {
        const telefono = t.cliente?.telefono || '';
        const valido = telefonoValido(telefono);
        const cuerpo = armarMensaje(t, negocio);
        let id = null;
        let link = null;
        if (valido) {
          link = linkWhatsApp(telefono, cuerpo);
          const creado = await prisma.mensajeProgramado.upsert({
            where: {
              negocioId_tipo_turnoId: { negocioId: negocio.id, tipo: 'RECORDATORIO', turnoId: t.id },
            },
            create: {
              negocioId: negocio.id,
              tipo: 'RECORDATORIO',
              destino: telefono,
              cuerpo,
              linkWhatsApp: link,
              turnoId: t.id,
              clienteId: t.clienteId,
              agendadoPara: t.fecha,
            },
            update: { linkWhatsApp: link },
          });
          id = creado.id;
        }
        items.push({
          id,
          turnoId: t.id,
          nombre: t.cliente?.nombre || 'Cliente',
          telefono: telefono || null,
          telefonoValido: valido,
          fecha: t.fecha,
          hora: horaCorta(t.fecha),
          servicio: t.servicio?.nombre || '',
          profesional: t.profesional?.usuario?.nombre || null,
          mensaje: cuerpo,
          linkWhatsApp: link,
          linkConfirmar: t.tokenConfirmacion ? `${BASE_URL}/confirmar/${t.tokenConfirmacion}` : null,
        });
      }

      return NextResponse.json({ dia: 'manana', items });
    }

    const config = parseConfig(negocio.config);
    const horasAntes = config.recordatorioHorasAntes;
    const ahora = new Date();
    const fin = new Date();
    fin.setHours(fin.getHours() + horasAntes);

    const turnos = await prisma.turno.findMany({
      where: {
        negocioId: negocio.id,
        estado: 'PENDIENTE',
        fecha: { gte: ahora, lte: fin },
        recordatorioEnviadoEn: null,
      },
      orderBy: { fecha: 'asc' },
      include: { cliente: true, servicio: true },
    });
    return NextResponse.json({ turnos, horasAntes });
  } catch (error) {
    console.error('[recordatorios/pendientes]', error);
    return NextResponse.json({ error: 'Error al obtener recordatorios' }, { status: 500 });
  }
}