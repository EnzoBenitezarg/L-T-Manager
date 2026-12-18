// Permisos por rol dentro de un negocio (multi-tenant local).
//
// roles: DUENIO  -> dueño de la cuenta (acceso total)
//        ADMIN   -> puede administrar configuración, equipo y reportes
//        EMPLEADO-> opera el día a día (agenda, clientes, cobros, ventas)
export const ROLES = {
  DUENIO: 'DUENIO',
  ADMIN: 'ADMIN',
  EMPLEADO: 'EMPLEADO',
};

// Tipo de cuenta del usuario (qué portal ve en la app)
export const TIPOS = {
  NEGOCIO: 'NEGOCIO', // dueño de uno o más negocios
  EMPLEADO: 'EMPLEADO', // trabaja para negocios que lo sumaron por email
  CLIENTE: 'CLIENTE', // reserva turnos en el portal público
};

export const ROL_ETIQUETA = {
  DUENIO: 'Dueño',
  ADMIN: 'Encargado',
  EMPLEADO: 'Empleado',
};

// Módulos que un EMPLEADO NO ve (finanzas / administración del negocio)
export const MODULOS_PRIVADOS = ['configuracion', 'pagina', 'gastos', 'panorama', 'compras', 'fidelizacion'];

export function esAdmin(miembro) {
  return !!miembro && [ROLES.DUENIO, ROLES.ADMIN].includes(miembro.rol);
}

// ¿El miembro tiene una lista explícita de módulos permitidos?
// modulosPermitidos se guarda como JSON string; null = usar el default según rol.
export function modulosPermitidos(miembro) {
  if (!miembro?.modulosPermitidos) return null;
  if (Array.isArray(miembro.modulosPermitidos)) return miembro.modulosPermitidos;
  if (typeof miembro.modulosPermitidos === 'string') {
    try {
      const arr = JSON.parse(miembro.modulosPermitidos);
      return Array.isArray(arr) ? arr : null;
    } catch {
      return null;
    }
  }
  return null;
}

// ¿Un usuario es administrador de este negocio?
// Cierto si es el dueño de la cuenta (usuarioId) o un miembro con rol admin/dueño.
export function esAdminDeNegocio(usuario, negocio, miembro) {
  if (usuario && negocio && negocio.usuarioId === usuario.id) return true;
  return esAdmin(miembro);
}

// ¿Es el dueño? El titular de la cuenta o un miembro con rol DUENIO.
// Un encargado (ADMIN) no entra: horarios y reglas de reserva son del dueño.
export function esDuenioDeNegocio(usuario, negocio, miembro) {
  if (usuario && negocio && negocio.usuarioId === usuario.id) return true;
  return miembro?.rol === ROLES.DUENIO;
}

// La ficha del dueño solo la toca el dueño: un encargado no puede degradarlo ni apagarlo.
export function puedeEditarMiembro(usuario, negocio, miembro, objetivo) {
  const objetivoEsDuenio = objetivo.rol === ROLES.DUENIO || objetivo.usuarioId === negocio.usuarioId;
  return !objetivoEsDuenio || esDuenioDeNegocio(usuario, negocio, miembro);
}

// ¿El miembro puede acceder a ese módulo de la sidebar?
export function puedeModulo(miembro, key) {
  if (!miembro) return true; // dueño sin registro de miembro = acceso total
  if (esAdmin(miembro)) return true;
  const permitidos = modulosPermitidos(miembro);
  if (permitidos) return permitidos.includes(key);
  return !MODULOS_PRIVADOS.includes(key);
}

// Filtra los items del negocio según el rol del miembro activo.
// "Mi zona" es la agenda personal + comisiones del empleado: el dueño/encargado
// ya ve todo desde Turnos, así que solo se muestra para empleados.
export function itemsDelNegocioFiltrados(items, miembro) {
  if (!miembro || esAdmin(miembro)) {
    return items.filter((i) => i.key !== 'mizona');
  }
  const permitidos = modulosPermitidos(miembro);
  if (permitidos) return items.filter((i) => permitidos.includes(i.key));
  return items.filter((i) => !MODULOS_PRIVADOS.includes(i.key));
}