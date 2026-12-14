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
// `usuarios: null` significa sin límite (plan Empresa). No usar Infinity: el
// valor viaja a componentes cliente y no es serializable.

export const LIMITE_PLAN = {
  TRIAL: 1,
  STARTER: 1,
  PYME: 3,
  EMPRESA: 10,
};

// Duración de la prueba gratis sin tarjeta.
export const DIAS_TRIAL = 14;

// Ventana en la que un pago de plan recién recibido sigue pudiendo activarse
// (transferencias y boletos acreditan tarde). La usa el webhook de MercadoPago
// para validar la intención y la limpieza del cron para descartar obsoletas.
export const DIAS_VENTANA_PLAN = 7;

export const PLANES = [
  {
    key: 'STARTER',
    nombre: 'Básico',
    precio: '$24.000',
    precioNumero: 24000,
    periodo: '/mes',
    negocios: LIMITE_PLAN.STARTER,
    usuarios: 2,
    consultasIA: 500,
    reservasOnline: true,
    paginaCompleta: false,
    tagline: 'Para empezar, sin quedarte corto.',
    destacado: false,
    features: [
      '1 negocio · 2 usuarios',
      'Turnos, clientes y stock sin límite',
      'Página para reservas online: datos, horarios, 3 fotos y WhatsApp',
      '500 consultas al asistente por mes',
      'Reportes del mes',
    ],
  },
  {
    key: 'PYME',
    nombre: 'Pyme',
    precio: '$49.000',
    precioNumero: 49000,
    periodo: '/mes',
    negocios: LIMITE_PLAN.PYME,
    usuarios: 5,
    consultasIA: 2000,
    reservasOnline: true,
    paginaCompleta: true,
    tagline: 'El que elige la mayoría cuando el negocio crece.',
    destacado: true,
    features: [
      'Hasta 3 negocios · 5 usuarios',
      'Todo lo del Básico, sin límite',
      'Página completa: colores, mosaico, sellos, preguntas y aviso',
      'Reservas online + recordatorios por WhatsApp',
      '2.000 consultas al asistente',
      'Reportes del año y exportación',
    ],
  },
  {
    key: 'EMPRESA',
    nombre: 'Empresa',
    precio: '$79.000',
    precioNumero: 79000,
    periodo: '/mes',
    negocios: LIMITE_PLAN.EMPRESA,
    usuarios: null, // sin límite
    consultasIA: 8000,
    reservasOnline: true,
    paginaCompleta: true,
    tagline: 'Para quien maneja más de un local.',
    destacado: false,
    features: [
      'Varios locales en la misma cuenta',
      'Usuarios sin límite',
      'Panel comparativo entre locales',
      'Página completa con datos de empresa (CUIT e IVA)',
      '8.000 consultas compartidas',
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

// Las reservas online y la página pública van en todos los planes.
export function planPermiteReservas(planKey) {
  if (planKey === 'TRIAL') return true; // durante la prueba se ve todo
  return Boolean(planPorKey(planKey)?.reservasOnline);
}

// Básico tiene una página simple (datos, horarios, 3 fotos, WhatsApp);
// desde Pyme es completa. Durante la prueba se ve todo.
export const FOTOS_PAGINA_SIMPLE = 3;

export function planPaginaCompleta(planKey) {
  if (planKey === 'TRIAL') return true;
  return Boolean(planPorKey(planKey)?.paginaCompleta);
}

export function maxFotosPagina(planKey, maximoCompleto) {
  return planPaginaCompleta(planKey) ? maximoCompleto : FOTOS_PAGINA_SIMPLE;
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

// Trabaja en un negocio ajeno y no tiene ninguno propio: usa el plan de quien lo
// sumó. Pasa con cuentas que se registraron como negocio y después las agregó
// otro dueño; el `tipo` de la cuenta no alcanza para distinguirlas.
export function trabajaParaOtro(usuario) {
  const propios = usuario?.negocios || [];
  const equipos = (usuario?.miembros || []).filter((m) => m.activo !== false);
  return propios.length === 0 && equipos.length > 0;
}

// Cuenta de negocio que todavía no tiene un plan vigente propio ni ajeno.
// `usuario` tiene que venir con `negocios` y `miembros`.
export function debeElegirPlan(usuario) {
  return usuario?.tipo === 'NEGOCIO' && !puedeEntrarAlPanel(usuario) && !trabajaParaOtro(usuario);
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
