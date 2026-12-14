// Sellos: lo que el cliente quiere saber de un vistazo antes de ir o pedir
// ("¿aceptan tarjeta?", "¿hacen factura A?", "¿hay estacionamiento?").
// Puro: lo usan el panel, la página pública y los tests.
// `picto` es el dibujo de src/components/ui/Picto.jsx; `para` son las
// categorías de rubros.js donde conviene sugerirlo primero.

export const MAX_SELLOS = 8;

export const SELLOS = [
  { key: 'tarjetas', label: 'Aceptamos tarjetas', picto: 'tarjeta', para: ['*'] },
  { key: 'transferencia', label: 'Transferencia y QR', picto: 'transferencia', para: ['*'] },
  { key: 'facturaA', label: 'Factura A y B', picto: 'factura', para: ['empresas', 'comercio', 'oficios', 'profesionales'] },
  { key: 'cuentaCorriente', label: 'Cuenta corriente', picto: 'libreta', para: ['empresas', 'comercio'] },
  { key: 'envios', label: 'Envíos', picto: 'envio', para: ['empresas', 'comercio', 'comida'] },
  { key: 'retiro', label: 'Retiro en el local', picto: 'bolsa', para: ['comercio', 'comida', 'empresas'] },
  { key: 'domicilio', label: 'Vamos a domicilio', picto: 'casa', para: ['oficios', 'salud', 'belleza'] },
  { key: 'presupuestoGratis', label: 'Presupuesto sin cargo', picto: 'etiqueta', para: ['oficios', 'empresas', 'profesionales'] },
  { key: 'garantia', label: 'Trabajos con garantía', picto: 'escudo', para: ['oficios', 'empresas'] },
  { key: 'matriculado', label: 'Profesional matriculado', picto: 'roseta', para: ['salud', 'profesionales'] },
  { key: 'obrasSociales', label: 'Obras sociales y prepagas', picto: 'cruz', para: ['salud'] },
  { key: 'turnoHoy', label: 'Turnos para el mismo día', picto: 'calendario', para: ['belleza', 'salud', 'deporte'] },
  { key: 'horarioExtendido', label: 'Horario extendido', picto: 'reloj', para: ['comida', 'comercio', 'deporte'] },
  { key: 'estacionamiento', label: 'Estacionamiento', picto: 'estacionamiento', para: ['salud', 'deporte', 'comida', 'belleza'] },
  { key: 'wifi', label: 'Wi-Fi para clientes', picto: 'wifi', para: ['comida', 'belleza', 'educacion'] },
  { key: 'accesible', label: 'Acceso para silla de ruedas', picto: 'accesible', para: ['*'] },
  { key: 'aire', label: 'Aire acondicionado', picto: 'copo', para: ['belleza', 'deporte', 'comida', 'educacion'] },
  { key: 'chicos', label: 'Apto para chicos', picto: 'cara', para: ['comida', 'deporte', 'educacion', 'belleza'] },
  { key: 'mascotas', label: 'Se aceptan mascotas', picto: 'huella', para: ['comida', 'comercio'] },
  { key: 'sinTacc', label: 'Opciones sin TACC', picto: 'espiga', para: ['comida'] },
  { key: 'empresas', label: 'Atención a empresas', picto: 'edificio', para: ['empresas', 'profesionales', 'oficios'] },
  { key: 'idiomas', label: 'Atendemos en inglés', picto: 'globo', para: ['profesionales', 'educacion', 'salud'] },
];

const POR_KEY = new Map(SELLOS.map((s) => [s.key, s]));

export const selloDe = (key) => POR_KEY.get(key) || null;

// Primero los que tienen sentido para la categoría, después el resto.
export function sellosParaCategoria(categoria) {
  const encaja = (s) => s.para.includes('*') || s.para.includes(categoria);
  return [...SELLOS.filter(encaja), ...SELLOS.filter((s) => !encaja(s))];
}

export function limpiarSellos(v) {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((k) => POR_KEY.has(k)))].slice(0, MAX_SELLOS);
}
