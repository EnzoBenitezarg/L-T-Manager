// Fuente única de verdad de los planes de L&T Manager.
//
// Qué limita realmente cada plan hoy: la cantidad de negocios por cuenta
// (se aplica en src/app/api/negocios/route.js). Los módulos de la app se
// filtran por rubro y por rol, NO por plan: no hay funciones bloqueadas.
// Si eso cambia, se cambia acá y la landing y /plan quedan consistentes.
//
// Precios finales en pesos, IVA incluido (ver cláusula 5 de Términos).
// `precioNumero` es el monto que se manda a MercadoPago: no duplicar montos
// en las rutas de API.

export const LIMITE_PLAN = {
  STARTER: 1,
  PYME: 3,
  EMPRESA: 100,
};

export const PLANES = [
  {
    key: 'STARTER',
    nombre: 'Básico',
    precio: '$17.900',
    precioNumero: 17900,
    periodo: '/mes',
    negocios: LIMITE_PLAN.STARTER,
    tagline: 'Para ordenar un local',
    destacado: false,
    features: [
      '1 negocio',
      'Todas las funciones de la app',
      'Reservas online para tus clientes',
    ],
  },
  {
    key: 'PYME',
    nombre: 'Pyme',
    precio: '$34.900',
    precioNumero: 34900,
    periodo: '/mes',
    negocios: LIMITE_PLAN.PYME,
    tagline: 'Para dos o tres locales',
    destacado: true,
    features: [
      'Hasta 3 negocios',
      'Todo lo del plan Básico',
      'Una sola cuenta para tus locales',
    ],
  },
  {
    key: 'EMPRESA',
    nombre: 'Empresa',
    precio: '$74.900',
    precioNumero: 74900,
    periodo: '/mes',
    negocios: LIMITE_PLAN.EMPRESA,
    tagline: 'Para grupos con varios locales',
    destacado: false,
    features: [
      'Hasta 100 negocios',
      'Todo lo del plan Pyme',
      'Un panel para todo el grupo',
    ],
  },
];

export function planPorKey(key) {
  return PLANES.find((p) => p.key === key) || null;
}

// El plan estaba confirmado, pero la suscripción ya venció y no se renovó.
export function planVencido(usuario) {
  if (!usuario?.planVence) return false;
  return new Date(usuario.planVence).getTime() < Date.now();
}

// Puede usar el panel: eligió plan y la suscripción no venció.
// (Un plan cancelado sigue habilitado hasta su vencimiento.)
export function puedeEntrarAlPanel(usuario) {
  return Boolean(usuario?.planConfirmado) && !planVencido(usuario);
}
