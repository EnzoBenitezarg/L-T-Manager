// Acciones de agenda de Milo que necesitan armar el pedido a mano (como iaPlata.js,
// pero sin plata). Reciben los datos ya validados por iaHerramientas.

import prisma from '@/lib/prisma';
import { leerHora } from './tiempos.js';

const dos = (n) => String(n).padStart(2, '0');
const diaTexto = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const minutos = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));

export async function prepararBloqueo({ negocioId, datos }) {
  const dia = new Date(datos.dia);
  dia.setHours(0, 0, 0, 0);
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  if (dia < hoy) return { error: 'ese día ya pasó' };

  const desde = datos.desde ? leerHora(datos.desde) : null;
  const hasta = datos.hasta ? leerHora(datos.hasta) : null;
  if ((datos.desde && !desde) || (datos.hasta && !hasta)) return { error: 'no entendí la hora. Dímela como 14:00' };
  if ((desde && !hasta) || (!desde && hasta)) return { error: '¿desde qué hora hasta qué hora?' };
  if (desde && minutos(hasta) <= minutos(desde)) return { error: 'la hora de fin tiene que ser después de la de inicio' };
  const diaCompleto = !desde;

  // Avisar qué turnos quedan adentro: el bloqueo no los cancela.
  const fin = new Date(dia);
  fin.setDate(fin.getDate() + 1);
  const turnos = await prisma.turno.findMany({
    where: { negocioId, fecha: { gte: dia, lt: fin }, estado: { notIn: ['CANCELADO', 'NO_SHOW'] } },
    select: { fecha: true, cliente: { select: { nombre: true } } },
    orderBy: { fecha: 'asc' },
  });
  const pisados = turnos.filter((t) => {
    if (diaCompleto) return true;
    const m = t.fecha.getHours() * 60 + t.fecha.getMinutes();
    return m >= minutos(desde) && m < minutos(hasta);
  });

  const nombreDia = dia.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
  const cuando = diaCompleto ? `${nombreDia}, todo el día` : `${nombreDia}, de ${desde} a ${hasta}`;
  const detalle = [{ etiqueta: 'Cuándo', valor: cuando }];
  if (datos.motivo) detalle.push({ etiqueta: 'Motivo', valor: datos.motivo });
  if (pisados.length) {
    detalle.push({
      etiqueta: 'Ojo',
      valor: `${pisados.length === 1 ? 'hay 1 turno' : `hay ${pisados.length} turnos`} en ese horario (${pisados
        .slice(0, 4)
        .map((t) => `${dos(t.fecha.getHours())}:${dos(t.fecha.getMinutes())} ${t.cliente?.nombre || ''}`.trim())
        .join(', ')}). No se cancelan solos`,
    });
  }

  return {
    cuerpo: { fecha: diaTexto(dia), horaInicio: desde, horaFin: hasta, diaCompleto, motivo: datos.motivo || null },
    detalle,
    resumen: `Sin turnos el ${cuando}${pisados.length ? ` (pisa ${pisados.length})` : ''}`,
  };
}
