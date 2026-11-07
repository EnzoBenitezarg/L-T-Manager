// Fuente única de verdad de los planes de B&T Manager.
//
// Qué limita cada plan: cantidad de negocios, cantidad de usuarios del equipo y
// consultas mensuales al asistente. Las reservas online se habilitan desde Pro.
// Si cambia la grilla, se cambia acá y la landing, /plan y los límites del
// servidor quedan consistentes.
//
// Precios finales en pesos, IVA incluido (ver cláusula 5 de Términos).
// `precioNumero` es el monto que se manda a MercadoPago: no duplicar montos
// en las rutas de API.
//
// `usuarios: null` significa sin límite (plan Multi). No usar Infinity: el
// valor viaja a componentes cliente y no es serializable.

export const LIMITE_PLAN = {
  TRIAL: 1,
  STARTER: 1,
  PYME: 1,
  EMPRESA: 3,
};

// Duración de la prueba gratis sin tarjeta (N6).
export const DIAS_TRIAL = 14;

// Ventana en la que un pago de plan recién recibido sigue pudiendo activarse
// (transferencias y boletos acreditan tarde). La usa el webhook de MercadoPago
// para validar la intención y la limpieza del cron para descartar obsoletas.
export const DIAS_VENTANA_PLAN = 7;

export const PLANES = [
  {
    key: 'STARTER',
    nombre: 'Básico',
    precio: '$14.900',
    precioNumero: 14900,
    periodo: '/mes',
    negocios: LIMITE_PLAN.STARTER,
    usuarios: 2,
    consultasIA: 500,
    reservasOnline: false,
    tagline: 'Para empezar, sin quedarte corto.',
    destacado: false,
    features: [
      '1 negocio · 2 usuarios',
      'Turnos, clientes y stock sin límite',
      '500 consultas al asistente por mes',
      'Reportes del mes',
    ],
  },
  {
    key: 'PYME',
    nombre: 'Pyme',
    precio: '$27.900',
    precioNumero: 27900,
    periodo: '/mes',
    negocios: LIMITE_PLAN.PYME,
    usuarios: 5,
    consultasIA: 1500,
    reservasOnline: true,
    tagline: 'El que elige la mayoría cuando el negocio crece.',
    destacado: true,
    features: [
      '1 negocio · hasta 5 usuarios',
      'Todo lo del Básico, sin límite',
      'Reservas online + recordatorios por WhatsApp',
      '1.500 consultas al asistente',
      'Reportes del año y exportación',
    ],
  },
  {
    key: 'EMPRESA',
    nombre: 'Empresa',
    precio: '$49.900',
    precioNumero: 49900,
    periodo: '/mes',
    negocios: LIMITE_PLAN.EMPRESA,
    usuarios: null, // sin límite
    consultasIA: 4000,
    reservasOnline: true,
    tagline: 'Para quien maneja más de un local.',
    destacado: false,
    features: [
      'Hasta 3 negocios en la misma cuenta',
      'Usuarios sin límite',
      'Panel comparativo entre locales',
      '4.000 consultas compartidas',
      'Soporte prioritario',
    ],
  },
];

export function planPorKey(key) {
  return PLANES.find((p) => p.key === key) || null;
}

// Cantidad de usuarios permitidos por plan. `null` en el plan = sin límite.
export function limiteUsuarios(planKey) {
  const plan = planPorKey(planKey);
  if (!plan) return 2; // sin plan válido, el mínimo
  return plan.usuarios === null || plan.usuarios === undefined ? Infinity : plan.usuarios;
}

// Consultas mensuales al asistente que incluye el plan.
export function limiteConsultasIA(planKey) {
  return planPorKey(planKey)?.consultasIA ?? 400;
}

// Las reservas online (página pública) se habilitan desde Pro.
export function planPermiteReservas(planKey) {
  if (planKey === 'TRIAL') return true; // durante la prueba se ve todo
  return Boolean(planPorKey(planKey)?.reservasOnline);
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

// ---------------------------------------------------------------- trial (N6)

// Puede tomar la prueba gratis: nunca confirmó plan, nunca venció nada
// y jamás usó un trial (planTrial queda en true para siempre).
export function puedeIniciarTrial(usuario) {
  if (!usuario) return false;
  if (usuario.planConfirmado) return false;
  if (usuario.planVence) return false;
  if (usuario.planTrial) return false;
  return true;
}

// Días enteros que le quedan de trial (redondeo hacia arriba).
// null si el usuario no tiene trial; 0 si ya venció.
export function diasRestantesTrial(usuario) {
  if (!usuario?.planVence || usuario.plan !== 'TRIAL') return null;
  const ms = new Date(usuario.planVence).getTime() - Date.now();
  if (ms <= 0) return 0;
  return Math.ceil(ms / (24 * 60 * 60 * 1000));
}

// Patch de alta del trial: se aplica sobre el usuario con update de Prisma.
export function datosAltaTrial() {
  return {
    plan: 'TRIAL',
    planTrial: true,
    planConfirmado: true,
    planVence: new Date(Date.now() + DIAS_TRIAL * 24 * 60 * 60 * 1000),
  };
}
