// Qué ficha de cliente recibe una reserva online.
import { TIPOS } from './permisos.js';
import { emailVerificado } from './identidad.js';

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
// hace falta una cuenta con el email verificado y que coincida ese email con el
// de la ficha, o el nombre de la ficha con el de la reserva o el del registro.
function fichaReclamable(ficha, usuario, nombreReserva) {
  if (!emailVerificado(usuario)) return false;
  if (ficha.email && ficha.email === usuario.email) return true;
  const n1 = normalizarNombre(nombreReserva);
  const n2 = normalizarNombre(usuario.nombre);
  const nFicha = normalizarNombre(ficha.nombre);
  return (!!n1 && nFicha === n1) || (!!n2 && nFicha === n2);
}

export async function fichaDelCliente(tx, { negocioId, usuario, nombre, telefono }) {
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
      email: esCliente && emailVerificado(usuario) ? usuario.email : null,
      usuarioId: esCliente ? usuario.id : null,
    },
  });
}
