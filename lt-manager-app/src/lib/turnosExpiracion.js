// Lógica pura de expiración de señas promesa (Task 3c), separada de
// src/lib/turnos.js para que los tests la importen sin cargar Prisma.
// La ejecución contra la DB vive en turnos.js (expirarSeniasPendientes).

//60 minutos (y no los 15 del flujo de pago online): la seña acá es una
// promesa de transferencia/efectivo, y una transferencia tarda en llegar.
export const MINUTOS_SENA_PROMESA = 60;

export function corteSeniasPendientes({ ahora = new Date(), minutos = MINUTOS_SENA_PROMESA } = {}) {
  return new Date(new Date(ahora).getTime() - minutos * 60000);
}

// Condición declarativa de expiración. Se expone separada para poder testearla
// y para que el updateMany sea atómico: si el negocio confirma el turno entre
// el select y el update, el update no matchea nada y no se cancela nada.
export function whereSeniasExpiradas({ ahora = new Date(), minutos = MINUTOS_SENA_PROMESA } = {}) {
  return {
    estado: 'PENDIENTE',
    origen: 'WEB',
    senia: { gt: 0 },
    confirmado: false,
    creadoEn: { lt: corteSeniasPendientes({ ahora, minutos }) },
  };
}
