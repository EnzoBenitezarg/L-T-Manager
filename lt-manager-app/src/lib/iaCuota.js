// Cuota mensual de consultas al asistente (Tarea 7 del plan de funciones).
//
// El contador vive en la cuenta del dueño (`Usuario.iaConsultasMes` + `iaMes`)
// para que en Multi las consultas se compartan entre locales. Si cambia el mes,
// el contador arranca de cero sin necesidad de un cron.

import { limiteConsultasIA } from './planes.js';

// 'YYYY-MM' en hora local del negocio.
export function mesActual(fecha = new Date()) {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  return `${anio}-${mes}`;
}

function usadasEnElMes(usuario, mes) {
  if (!usuario || usuario.iaMes !== mes) return 0;
  const n = Number(usuario.iaConsultasMes);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// ¿Puede hacer una consulta más? Devuelve el estado completo para la UI.
export function puedeConsultarIA(planKey, usuario, hoy = new Date()) {
  const limite = limiteConsultasIA(planKey);
  const mes = mesActual(hoy);
  const usadas = usadasEnElMes(usuario, mes);
  return {
    permitido: usadas < limite,
    usadas,
    limite,
    restantes: Math.max(0, limite - usadas),
    mes,
  };
}

// Patch para `prisma.usuario.update` que suma una consulta (y resetea si cambió
// el mes). Se calcula sobre el estado leído antes de llamar al modelo.
export function patchConsultaIA(usuario, hoy = new Date()) {
  const mes = mesActual(hoy);
  return {
    iaConsultasMes: usadasEnElMes(usuario, mes) + 1,
    iaMes: mes,
  };
}

// Texto de error para el usuario final.
export function mensajeCuotaAgotada(limite) {
  return `Llegaste a las ${Number(limite).toLocaleString('es-AR')} consultas del plan este mes. El mes que viene se renuevan.`;
}
