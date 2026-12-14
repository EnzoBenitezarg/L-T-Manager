// Mensajes que Milo deja listos para WhatsApp. Nunca los manda: arma el link y
// el dueño toca "Abrir WhatsApp" y envía desde su teléfono.

import prisma from '@/lib/prisma';
import { linkWhatsapp } from '@/lib/paginaNegocio';

export const MAX_MENSAJES = 10;

const limpio = (v, max) => String(v ?? '').trim().slice(0, max);

/**
 * Recibe [{ cliente, texto }] del modelo. Busca cada cliente dentro del negocio y
 * devuelve [{ cliente, texto, link }]. Un cliente que no existe se descarta: no
 * se le escribe a nadie inventado.
 */
export async function prepararMensajes(negocioId, pedidos) {
  if (!Array.isArray(pedidos)) return [];
  const salida = [];
  const vistos = new Set();

  for (const p of pedidos.slice(0, MAX_MENSAJES)) {
    const termino = limpio(p?.cliente, 80);
    const texto = limpio(p?.texto, 700);
    if (!termino || !texto) continue;

    const where = /^\d+$/.test(termino)
      ? { negocioId, id: Number(termino) }
      : { negocioId, nombre: { contains: termino, mode: 'insensitive' } };
    let cliente = null;
    try {
      const encontrados = await prisma.cliente.findMany({ where, take: 3, select: { id: true, nombre: true, telefono: true } });
      const exacto = encontrados.find((c) => c.nombre.trim().toLowerCase() === termino.toLowerCase());
      cliente = exacto || (encontrados.length === 1 ? encontrados[0] : null);
    } catch {
      cliente = null;
    }
    if (!cliente || vistos.has(cliente.id)) continue;
    vistos.add(cliente.id);

    salida.push({
      id: cliente.id,
      cliente: cliente.nombre,
      texto,
      link: cliente.telefono ? linkWhatsapp(cliente.telefono, texto) || null : null,
    });
  }
  return salida;
}
