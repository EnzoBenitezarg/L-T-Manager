// Límites del equipo según el plan (Tarea 6 del plan de funciones).
// La cuenta del dueño define el plan; el negocio activo define cuántos
// miembros hay. Todos los planes con tope tienen un solo negocio, así que
// contar por negocio y contar por cuenta da lo mismo.

export function puedeAgregarMiembro(miembrosActuales, limiteDelPlan) {
  const actuales = Number(miembrosActuales) || 0;
  if (limiteDelPlan === null || limiteDelPlan === undefined) return false;
  return actuales < limiteDelPlan;
}

// Texto para el mensaje de error y la UI.
export function textoLimiteUsuarios(limite) {
  if (!Number.isFinite(limite)) return 'sin límite';
  return `${limite} ${limite === 1 ? 'usuario' : 'usuarios'}`;
}
