// Landing pages por segmento (feature M4): un solo template, textos por segmento.
// Los 11 rubros de navegacion.js se agrupan en 4 segmentos. Nada se saca del producto.
import { RUBROS, MODULOS } from './navegacion';

export const SEGMENTOS = [
  {
    slug: 'belleza',
    icono: 'scissors',
    nombre: 'Belleza',
    titulo: 'Turnos por WhatsApp y comisiones sin planillas',
    acento: 'sin planillas',
    subtitulo:
      'Tus clientes reservan con tu link, cada profesional carga sus servicios y todo el cobro queda en la caja del día.',
    beneficios: [
      {
        icono: 'whatsapp',
        titulo: 'El link va donde ya hablás',
        texto:
          'Compartís tu link de reservas en WhatsApp o Instagram y el turno entra solo a la agenda. Dejás de contestar "¿tenés lugar?" todo el día.',
      },
      {
        icono: 'calendar',
        titulo: 'La agenda y las comisiones de cada profesional',
        texto:
          'Cada barbero o esteticista carga sus turnos y los servicios que hizo. Las comisiones se suman solas y liquidás sin planilla.',
      },
      {
        icono: 'cash',
        titulo: 'Cobrás y queda en la caja',
        texto:
          'Anotás el servicio, la seña o la propina en dos toques. Queda en la caja del día y no se te escapa ningún turno sin cobrar.',
      },
    ],
    queOfrece: [
      'Reservas online con tu link',
      'Agenda por profesional',
      'Comisiones por servicio',
      'Señas y propinas',
      'Recordatorios a clientes',
      'Caja y reportes del mes',
    ],
    modulosDestacados: ['turnos', 'clientes', 'servicios', 'ventas', 'productos', 'gastos', 'panorama', 'mensajes', 'ia'],
    rubros: ['BARBERIA', 'ESTETICA'],
    ctaTexto: 'Probar gratis',
    meta: {
      titulo: 'Software de turnos para barberías y estéticas · B&T Manager',
      descripcion:
        'Turnos que entran solos desde tu link de WhatsApp, comisiones por profesional y cobros sin planilla. Probá B&T Manager gratis.',
    },
  },
  {
    slug: 'gimnasios',
    icono: 'dumbbell',
    nombre: 'Gimnasios',
    titulo: 'Membresías al día y check-in sin cuaderno',
    acento: 'sin cuaderno',
    subtitulo:
      'Cobrás la cuota y el pase queda con su vencimiento. El panel te avisa quién se queda sin abono y el ingreso del día se marca sin cuaderno.',
    beneficios: [
      {
        icono: 'card',
        titulo: 'La cuota, registrada al instante',
        texto:
          'Cobrás la mensualidad y el pase queda anotado con su vencimiento. Nada de anotarlo en un papel que después se pierde.',
      },
      {
        icono: 'bell',
        titulo: 'Aviso antes de que venza',
        texto:
          'El panel te marca quién queda sin cuota esta semana. Un mensaje por WhatsApp y recuperás los que se iban en silencio.',
      },
      {
        icono: 'users',
        titulo: 'Check-in del día, sin cuaderno',
        texto:
          'Marcás quién entró y la asistencia queda sola. Ves qué horarios están llenos y cuáles podés aprovechar.',
      },
    ],
    queOfrece: [
      'Pases y vencimientos',
      'Cobro de mensualidades',
      'Check-in diario',
      'Aviso de cuota vencida',
      'Clientes y asistencias',
      'Caja y reportes del mes',
    ],
    modulosDestacados: ['turnos', 'clientes', 'servicios', 'ventas', 'gastos', 'panorama', 'ia'],
    rubros: ['GIMNASIO'],
    ctaTexto: 'Probar gratis',
    meta: {
      titulo: 'Software para gimnasios: cuotas, pases y check-in · B&T Manager',
      descripcion:
        'Membresías al día, avisos de vencimiento y check-in sin cuaderno, desde el celular. Probá B&T Manager gratis.',
    },
  },
  {
    slug: 'comercios',
    icono: 'store',
    nombre: 'Comercios',
    titulo: 'Ventas, stock y quién te debe, en el celular',
    acento: 'en el celular',
    subtitulo:
      'Anotás la venta en el momento, el stock se descuenta solo y los deudores quedan anotados. Todo desde el mostrador, con el celular en la mano.',
    beneficios: [
      {
        icono: 'cash',
        titulo: 'La venta, anotada en el momento',
        texto:
          'Cargás lo vendido y queda en la caja del día. El total se suma solo, sin libreta ni memoria.',
      },
      {
        icono: 'package',
        titulo: 'El stock se descuenta solo',
        texto:
          'Cada venta baja el stock y te avisa cuando un producto está por agotarse. Sabés qué reponer sin hacer inventario a mano.',
      },
      {
        icono: 'book',
        titulo: 'Los deudores, anotados',
        texto:
          'Lo que te deben queda anotado en la cuenta corriente del cliente. Con un toque lo marcás pagado y se acabó dudar si te debía.',
      },
    ],
    queOfrece: [
      'Ventas por mostrador',
      'Stock y avisos de reposición',
      'Cuenta corriente de deudores',
      'Gastos del día',
      'Clientes y compras frecuentes',
      'Reportes del mes',
    ],
    modulosDestacados: ['ventas', 'productos', 'clientes', 'gastos', 'panorama', 'mensajes', 'ia'],
    rubros: ['COMERCIO', 'ALMACEN', 'CARNICERIA', 'VERDULERIA', 'FERRETERIA', 'FARMACIA'],
    ctaTexto: 'Probar gratis',
    meta: {
      titulo: 'Software para comercios: ventas, stock y deudores · B&T Manager',
      descripcion:
        'Anotá ventas, controlá el stock y llevá la cuenta corriente de quién te debe, desde el mostrador. Probá B&T Manager gratis.',
    },
  },
  {
    slug: 'servicios',
    icono: 'utensils',
    nombre: 'Servicios',
    titulo: 'Reservas y cobros, sin papelitos',
    acento: 'sin papelitos',
    subtitulo:
      'Reservas de mesa, turnos de retiro y encargos entran en una sola agenda. Cada cobro queda anotado y el cierre del día se arma solo.',
    beneficios: [
      {
        icono: 'calendarRange',
        titulo: 'Reservas y turnos en una sola agenda',
        texto:
          'Las reservas de mesa y los turnos de retiro entran en la misma agenda. Nadie queda esperando porque se perdió el papelito.',
      },
      {
        icono: 'receipt',
        titulo: 'Cada encargo, identificado',
        texto:
          'Cada pedido, mesa o carga queda con su número y su estado: pendiente, en curso, cobrado. Sabés qué falta sin ir a preguntar.',
      },
      {
        icono: 'wallet',
        titulo: 'El cierre del día sale solo',
        texto:
          'Anotás cada cobro a medida que sale y al cierre el total ya está hecho. La caja cierra con números, no con memoria.',
      },
    ],
    queOfrece: [
      'Reservas de mesa',
      'Turnos y encargos',
      'Cobros por pedido',
      'Caja del día',
      'Clientes frecuentes',
      'Reportes del mes',
    ],
    modulosDestacados: ['turnos', 'clientes', 'servicios', 'ventas', 'gastos', 'panorama', 'mensajes', 'ia'],
    rubros: ['LAVANDERIA', 'RESTAURANTE'],
    ctaTexto: 'Probar gratis',
    meta: {
      titulo: 'Software para restaurantes y lavanderías · B&T Manager',
      descripcion:
        'Ordená reservas de mesa, encargos y cobros en una sola agenda, sin papelitos. Probá B&T Manager gratis.',
    },
  },
];

// Los que se muestran en la portada, el mapa del sitio y "otras familias".
// "Servicios" habla de restaurantes, que hoy está en pausa (ver lib/rubros.js):
// su página sigue andando si alguien entra con el link.
export const SEGMENTOS_VISIBLES = SEGMENTOS.filter((s) => s.slug !== 'servicios');

export function obtenerSegmento(slug) {
  return SEGMENTOS.find((s) => s.slug === slug) || null;
}

// Rubros del segmento, con su label e ícono (de navegacion.js)
export function segmentoRubros(seg) {
  return seg.rubros.map((key) => RUBROS.find((r) => r.key === key)).filter(Boolean);
}

// Módulos del segmento, con key y label (de navegacion.js)
export function segmentoModulos(seg) {
  return seg.modulosDestacados.map((key) => MODULOS.find((m) => m.key === key)).filter(Boolean);
}