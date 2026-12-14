// Rubros agrupados por categoría y qué necesita cada uno.
// Puro: lo usan el panel, el registro, la página pública y los tests.
//
// `modo` decide qué sección arma la página pública del negocio:
//   turnos    → el cliente elige servicio, día y hora (barbería, consultorio, taller)
//   catalogo  → el cliente arma un pedido con productos y lo manda por WhatsApp (almacén, ropa)
//   mayorista → igual que catálogo, pero con precio por mayor, unidad y pedido mínimo
//   consulta  → el cliente pide un presupuesto contando qué necesita (obra, mudanza, abogado)
//
// `campos` son los datos propios del rubro que el dueño completa en "Tu página"
// y que el cliente ve como ficha (obras sociales, zonas de reparto, garantía...).

export const MODOS = {
  turnos: { accion: 'Reservar turno', seccion: 'Reservá tu turno' },
  catalogo: { accion: 'Hacer un pedido', seccion: 'Armá tu pedido' },
  mayorista: { accion: 'Pedido mayorista', seccion: 'Armá tu pedido por mayor' },
  consulta: { accion: 'Pedir presupuesto', seccion: 'Contanos qué necesitás' },
};

export const CATEGORIAS = [
  { key: 'belleza', label: 'Belleza y cuidado' },
  { key: 'salud', label: 'Salud' },
  { key: 'deporte', label: 'Deporte y bienestar' },
  { key: 'comida', label: 'Comida y bebida' },
  { key: 'comercio', label: 'Comercios' },
  { key: 'empresas', label: 'Empresas y mayoristas' },
  { key: 'oficios', label: 'Oficios y servicios' },
  { key: 'profesionales', label: 'Profesionales' },
  { key: 'educacion', label: 'Educación' },
];

// Campos que se repiten entre rubros.
const C = {
  mediosPago: { key: 'mediosPago', label: 'Medios de pago', ejemplo: 'Efectivo, transferencia, Mercado Pago, tarjetas' },
  obrasSociales: { key: 'obrasSociales', label: 'Obras sociales y prepagas', ejemplo: 'OSDE, Swiss Medical, Galeno. Particulares también.', largo: true },
  matricula: { key: 'matricula', label: 'Matrícula', ejemplo: 'MN 123456' },
  modalidad: { key: 'modalidad', label: 'Modalidad', ejemplo: 'Presencial y por videollamada' },
  envios: { key: 'envios', label: 'Envíos', ejemplo: 'Envío gratis en el barrio desde $30.000' },
  retiro: { key: 'retiro', label: 'Retiro en el local', ejemplo: 'Sí, de lunes a sábado' },
  pedidoMinimo: { key: 'pedidoMinimo', label: 'Pedido mínimo', ejemplo: '$150.000', numero: true },
  zonasReparto: { key: 'zonasReparto', label: 'Zonas de reparto', ejemplo: 'CABA, zona norte y zona oeste', largo: true },
  diasReparto: { key: 'diasReparto', label: 'Días de reparto', ejemplo: 'Martes y viernes' },
  condiciones: { key: 'condiciones', label: 'Condiciones de pago', ejemplo: 'Contado, cheque a 30 días o cuenta corriente' },
  facturacion: { key: 'facturacion', label: 'Facturación', ejemplo: 'Factura A y B' },
  cobertura: { key: 'cobertura', label: 'Zona que cubrís', ejemplo: 'CABA y GBA norte', largo: true },
  garantia: { key: 'garantia', label: 'Garantía', ejemplo: '6 meses en mano de obra' },
  visita: { key: 'visita', label: 'Visita para presupuestar', ejemplo: 'Sin cargo dentro de la zona' },
  urgencias: { key: 'urgencias', label: 'Urgencias', ejemplo: 'Atendemos urgencias las 24 h' },
  domicilio: { key: 'domicilio', label: 'Atención a domicilio', ejemplo: 'Sí, con turno previo' },
  delivery: { key: 'delivery', label: 'Delivery', ejemplo: 'Por la app y propio, de 20 a 00 h' },
  comodidades: { key: 'comodidades', label: 'Comodidades', ejemplo: 'Vestuarios, duchas y estacionamiento' },
  marcas: { key: 'marcas', label: 'Marcas con las que trabajás', ejemplo: 'Ford, Chevrolet, VW, Fiat' },
  niveles: { key: 'niveles', label: 'Niveles y edades', ejemplo: 'Desde 6 años, inicial a avanzado' },
};

const turnosBelleza = [C.mediosPago];

// key: lo que se guarda en Negocio.rubro. Los 11 primeros existen desde antes: no cambiar.
export const RUBROS_INFO = [
  // Belleza y cuidado
  { key: 'BARBERIA', label: 'Barbería', emoji: '💈', icono: 'scissors', categoria: 'belleza', modo: 'turnos', desc: 'Peluquería y arreglo de barba', campos: turnosBelleza },
  { key: 'PELUQUERIA', label: 'Peluquería', emoji: '💇', icono: 'scissors', categoria: 'belleza', modo: 'turnos', desc: 'Corte, color y peinados', campos: turnosBelleza },
  { key: 'ESTETICA', label: 'Estética', emoji: '💅', icono: 'sparkles', categoria: 'belleza', modo: 'turnos', desc: 'Manicuría, depilación y belleza', campos: turnosBelleza },
  { key: 'SPA', label: 'Spa y masajes', emoji: '🧖', icono: 'sparkles', categoria: 'belleza', modo: 'turnos', desc: 'Masajes, circuitos y tratamientos', campos: [C.mediosPago, C.comodidades] },
  { key: 'TATUAJES', label: 'Tatuajes y piercing', emoji: '🖋️', icono: 'edit', categoria: 'belleza', modo: 'turnos', desc: 'Diseños, sesiones y perforaciones', campos: [C.mediosPago, { key: 'estilos', label: 'Estilos', ejemplo: 'Blackwork, realismo, fine line' }] },

  // Salud
  { key: 'CONSULTORIO', label: 'Consultorio médico', emoji: '🩺', icono: 'shield', categoria: 'salud', modo: 'turnos', desc: 'Consultas y controles', campos: [C.obrasSociales, C.matricula, C.modalidad] },
  { key: 'ODONTOLOGIA', label: 'Odontología', emoji: '🦷', icono: 'shield', categoria: 'salud', modo: 'turnos', desc: 'Consultas, limpiezas y tratamientos', campos: [C.obrasSociales, C.matricula, C.urgencias] },
  { key: 'PSICOLOGIA', label: 'Psicología', emoji: '🧠', icono: 'message', categoria: 'salud', modo: 'turnos', desc: 'Sesiones individuales y de pareja', campos: [C.obrasSociales, C.matricula, C.modalidad] },
  { key: 'KINESIOLOGIA', label: 'Kinesiología', emoji: '🦴', icono: 'users', categoria: 'salud', modo: 'turnos', desc: 'Rehabilitación y fisioterapia', campos: [C.obrasSociales, C.matricula, C.domicilio] },
  { key: 'VETERINARIA', label: 'Veterinaria', emoji: '🐾', icono: 'shield', categoria: 'salud', modo: 'turnos', desc: 'Consultas, vacunas y peluquería canina', campos: [C.urgencias, C.domicilio, C.mediosPago] },
  { key: 'FARMACIA', label: 'Farmacia', emoji: '💊', icono: 'pill', categoria: 'salud', modo: 'catalogo', desc: 'Medicamentos, perfumería y cuidado', campos: [C.obrasSociales, C.envios, C.mediosPago] },

  // Deporte y bienestar
  { key: 'GIMNASIO', label: 'Gimnasio', emoji: '💪', icono: 'dumbbell', categoria: 'deporte', modo: 'turnos', desc: 'Entrenamiento y suplementos', campos: [C.comodidades, C.mediosPago] },
  { key: 'ESTUDIO', label: 'Yoga y pilates', emoji: '🧘', icono: 'users', categoria: 'deporte', modo: 'turnos', desc: 'Clases grupales y personalizadas', campos: [C.niveles, C.comodidades] },
  { key: 'CANCHAS', label: 'Canchas y complejos', emoji: '⚽', icono: 'calendar', categoria: 'deporte', modo: 'turnos', desc: 'Alquiler de canchas por hora', campos: [C.comodidades, C.mediosPago, { key: 'superficie', label: 'Canchas', ejemplo: '3 de fútbol 5 de sintético, 1 de pádel' }] },

  // Comida y bebida
  { key: 'RESTAURANTE', label: 'Restaurante', emoji: '🍽️', icono: 'utensils', categoria: 'comida', modo: 'turnos', accion: 'Reservar mesa', desc: 'Comidas, servicio de mesa y delivery', campos: [C.delivery, C.mediosPago, { key: 'capacidad', label: 'Capacidad', ejemplo: '60 cubiertos, terraza y salón' }] },
  { key: 'CAFETERIA', label: 'Cafetería', emoji: '☕', icono: 'utensils', categoria: 'comida', modo: 'catalogo', desc: 'Café, pastelería y desayunos', campos: [C.delivery, C.retiro, C.mediosPago] },
  { key: 'PANADERIA', label: 'Panadería', emoji: '🥐', icono: 'basket', categoria: 'comida', modo: 'catalogo', desc: 'Pan, facturas y tortas por encargo', campos: [C.envios, C.retiro, { key: 'encargos', label: 'Encargos', ejemplo: 'Tortas con 48 h de anticipación' }] },
  { key: 'ROTISERIA', label: 'Rotisería y viandas', emoji: '🍗', icono: 'utensils', categoria: 'comida', modo: 'catalogo', desc: 'Comida para llevar y viandas', campos: [C.delivery, C.retiro, C.mediosPago] },

  // Comercios
  { key: 'COMERCIO', label: 'Comercio', emoji: '🏪', icono: 'store', categoria: 'comercio', modo: 'catalogo', desc: 'Venta de productos y atención', campos: [C.envios, C.retiro, C.mediosPago] },
  { key: 'ALMACEN', label: 'Almacén', emoji: '🛒', icono: 'basket', categoria: 'comercio', modo: 'catalogo', desc: 'Despensa y artículos varios', campos: [C.envios, C.retiro, C.mediosPago] },
  { key: 'KIOSCO', label: 'Kiosco', emoji: '🍬', icono: 'store', categoria: 'comercio', modo: 'catalogo', desc: 'Golosinas, bebidas y cigarrillos', campos: [C.envios, C.mediosPago] },
  { key: 'CARNICERIA', label: 'Carnicería', emoji: '🥩', icono: 'drumstick', categoria: 'comercio', modo: 'catalogo', desc: 'Cortes de carne y fiambrería', campos: [C.envios, C.retiro, C.mediosPago] },
  { key: 'VERDULERIA', label: 'Verdulería', emoji: '🥕', icono: 'carrot', categoria: 'comercio', modo: 'catalogo', desc: 'Frutas, verduras y artículos frescos', campos: [C.envios, C.retiro, C.mediosPago] },
  { key: 'FERRETERIA', label: 'Ferretería', emoji: '🔧', icono: 'wrench', categoria: 'comercio', modo: 'catalogo', desc: 'Herramientas y artículos de construcción', campos: [C.envios, C.retiro, C.mediosPago] },
  { key: 'INDUMENTARIA', label: 'Ropa y calzado', emoji: '👕', icono: 'shirt', categoria: 'comercio', modo: 'catalogo', desc: 'Indumentaria, calzado y accesorios', campos: [C.envios, { key: 'cambios', label: 'Cambios', ejemplo: 'Hasta 30 días con ticket' }, C.mediosPago] },
  { key: 'LIBRERIA', label: 'Librería', emoji: '📚', icono: 'book', categoria: 'comercio', modo: 'catalogo', desc: 'Útiles escolares, oficina y libros', campos: [C.envios, C.retiro, C.mediosPago] },

  // Empresas y mayoristas
  { key: 'DISTRIBUIDORA', label: 'Distribuidora', emoji: '🚚', icono: 'package', categoria: 'empresas', modo: 'mayorista', desc: 'Reparto a comercios con lista de precios', campos: [C.pedidoMinimo, C.zonasReparto, C.diasReparto, C.condiciones, C.facturacion] },
  { key: 'MAYORISTA', label: 'Mayorista', emoji: '📦', icono: 'package', categoria: 'empresas', modo: 'mayorista', desc: 'Venta por bulto a comercios y revendedores', campos: [C.pedidoMinimo, C.retiro, C.condiciones, C.facturacion] },
  { key: 'FABRICA', label: 'Fábrica o taller de producción', emoji: '🏭', icono: 'settings', categoria: 'empresas', modo: 'mayorista', desc: 'Producción propia y venta a negocios', campos: [C.pedidoMinimo, { key: 'plazoEntrega', label: 'Plazo de entrega', ejemplo: '7 a 10 días hábiles' }, C.condiciones, C.facturacion] },
  { key: 'LOGISTICA', label: 'Transporte y logística', emoji: '🛻', icono: 'send', categoria: 'empresas', modo: 'consulta', desc: 'Fletes, mudanzas y envíos', campos: [C.cobertura, { key: 'carga', label: 'Tipo de carga', ejemplo: 'Hasta 3.500 kg, cargas generales' }, { key: 'seguro', label: 'Seguro', ejemplo: 'Carga asegurada' }] },
  { key: 'AGENCIA', label: 'Agencia o estudio creativo', emoji: '🎯', icono: 'zap', categoria: 'empresas', modo: 'consulta', desc: 'Marketing, diseño y desarrollo', campos: [C.modalidad, { key: 'clientes', label: 'Clientes que confían', ejemplo: 'Más de 40 marcas', largo: true }] },

  // Oficios y servicios
  { key: 'LAVANDERIA', label: 'Lavandería', emoji: '🧺', icono: 'shirt', categoria: 'oficios', modo: 'turnos', desc: 'Lavado, planchado y encargos', campos: [C.retiro, C.envios, C.mediosPago] },
  { key: 'TALLER', label: 'Taller mecánico', emoji: '🚗', icono: 'wrench', categoria: 'oficios', modo: 'turnos', desc: 'Service, mecánica y chapa', campos: [C.marcas, C.garantia, C.mediosPago] },
  { key: 'SERVICIO_TECNICO', label: 'Servicio técnico', emoji: '📱', icono: 'smartphone', categoria: 'oficios', modo: 'consulta', desc: 'Celulares, computadoras y electro', campos: [C.garantia, C.domicilio, C.marcas] },
  { key: 'CONSTRUCCION', label: 'Construcción y reformas', emoji: '🧱', icono: 'wrench', categoria: 'oficios', modo: 'consulta', desc: 'Albañilería, plomería, electricidad', campos: [C.cobertura, C.visita, C.matricula, C.garantia] },
  { key: 'LIMPIEZA', label: 'Limpieza', emoji: '🧽', icono: 'sparkles', categoria: 'oficios', modo: 'consulta', desc: 'Hogares, oficinas y final de obra', campos: [C.cobertura, { key: 'productos', label: 'Productos', ejemplo: 'Llevamos todo lo necesario' }] },

  // Profesionales
  { key: 'ESTUDIO_CONTABLE', label: 'Estudio contable', emoji: '📊', icono: 'fileText', categoria: 'profesionales', modo: 'turnos', accion: 'Pedir una reunión', desc: 'Impuestos, monotributo y sueldos', campos: [C.matricula, C.modalidad] },
  { key: 'ESTUDIO_JURIDICO', label: 'Estudio jurídico', emoji: '⚖️', icono: 'book', categoria: 'profesionales', modo: 'turnos', accion: 'Pedir una consulta', desc: 'Asesoramiento y juicios', campos: [C.matricula, C.modalidad, { key: 'areas', label: 'Áreas', ejemplo: 'Laboral, familia, sucesiones', largo: true }] },
  { key: 'INMOBILIARIA', label: 'Inmobiliaria', emoji: '🏠', icono: 'key', categoria: 'profesionales', modo: 'consulta', desc: 'Venta, alquiler y tasaciones', campos: [C.matricula, C.cobertura, { key: 'operaciones', label: 'Operaciones', ejemplo: 'Venta, alquiler y tasaciones sin cargo' }] },

  // Educación
  { key: 'ACADEMIA', label: 'Academia e idiomas', emoji: '🎓', icono: 'book', categoria: 'educacion', modo: 'turnos', accion: 'Reservar clase', desc: 'Clases particulares, idiomas y apoyo', campos: [C.modalidad, C.niveles] },
];

const MODULOS_POR_MODO = {
  turnos: ['dashboard', 'turnos', 'clientes', 'servicios', 'ventas', 'productos', 'gastos', 'panorama', 'mensajes', 'ia'],
  catalogo: ['dashboard', 'ventas', 'productos', 'clientes', 'gastos', 'panorama', 'mensajes', 'ia'],
  mayorista: ['dashboard', 'ventas', 'productos', 'compras', 'presupuestos', 'clientes', 'gastos', 'panorama', 'mensajes', 'ia'],
  consulta: ['dashboard', 'presupuestos', 'turnos', 'clientes', 'servicios', 'ventas', 'gastos', 'panorama', 'mensajes', 'ia'],
};

// Los rubros de siempre conservan exactamente el menú que tenían.
const MODULOS_PROPIOS = {
  GIMNASIO: ['dashboard', 'turnos', 'clases', 'clientes', 'servicios', 'ventas', 'gastos', 'panorama', 'ia'],
  ESTUDIO: ['dashboard', 'turnos', 'clases', 'clientes', 'servicios', 'ventas', 'gastos', 'panorama', 'ia'],
  ALMACEN: ['dashboard', 'ventas', 'productos', 'clientes', 'servicios', 'gastos', 'panorama', 'mensajes', 'ia'],
  FERRETERIA: ['dashboard', 'productos', 'ventas', 'clientes', 'gastos', 'panorama', 'mensajes', 'ia'],
  RESTAURANTE: ['dashboard', 'turnos', 'clientes', 'ventas', 'productos', 'gastos', 'panorama', 'mensajes', 'ia'],
  LAVANDERIA: ['dashboard', 'turnos', 'clientes', 'servicios', 'ventas', 'gastos', 'panorama', 'mensajes', 'ia'],
};

export function rubroValido(key) {
  return RUBROS_INFO.some((r) => r.key === key);
}

export function infoRubro(key) {
  return RUBROS_INFO.find((r) => r.key === key) || RUBROS_INFO[0];
}

export function modoDe(key) {
  return infoRubro(key).modo;
}

export function accionDe(key) {
  const r = infoRubro(key);
  return r.accion || MODOS[r.modo].accion;
}

export function modulosDe(key) {
  const r = infoRubro(key);
  return MODULOS_PROPIOS[r.key] || MODULOS_POR_MODO[r.modo];
}

export function rubrosDeCategoria(categoria) {
  return RUBROS_INFO.filter((r) => r.categoria === categoria);
}

// Rubros que siguen andando para quien ya los tiene, pero no se ofrecen al
// crear una cuenta o un negocio: les faltan cosas clave (historia clínica,
// comandas, factura A, reparto). Ver docs/PROPOSITO.md, "Para quién".
const EN_PAUSA = new Set([
  'RESTAURANTE',
  'DISTRIBUIDORA', 'MAYORISTA', 'FABRICA', 'LOGISTICA',
  'CONSULTORIO', 'ODONTOLOGIA', 'PSICOLOGIA', 'KINESIOLOGIA',
  'ESTUDIO_JURIDICO', 'INMOBILIARIA',
]);

export function enPausa(key) {
  return EN_PAUSA.has(key);
}

// Lo que se puede elegir al dar de alta un negocio.
export const RUBROS_PARA_ALTA = RUBROS_INFO.filter((r) => !EN_PAUSA.has(r.key));

export function rubrosParaElegir(categoria) {
  return RUBROS_PARA_ALTA.filter((r) => r.categoria === categoria);
}

export const CATEGORIAS_PARA_ALTA = CATEGORIAS.filter((c) => rubrosParaElegir(c.key).length > 0);

// El rubro con el que se crea un negocio: si llega uno inválido o en pausa, barbería.
export function rubroParaAlta(key) {
  return rubroValido(key) && !enPausa(key) ? key : 'BARBERIA';
}
