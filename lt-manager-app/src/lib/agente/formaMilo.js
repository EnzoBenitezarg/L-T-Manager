// Qué forma toma Milo según el rubro del negocio.
// Cada forma es un objeto del oficio con la cara, los brazos y los pies de Milo.
// Si el rubro no tiene forma propia, Milo queda con su cuerpo de siempre.

const POR_RUBRO = {
  // Belleza y cuidado
  BARBERIA: 'poste',
  PELUQUERIA: 'frasco',
  ESTETICA: 'frasco',
  SPA: 'frasco',
  TATUAJES: 'frasco',
  // Salud
  CONSULTORIO: 'maletinMedico',
  KINESIOLOGIA: 'maletinMedico',
  ODONTOLOGIA: 'diente',
  FARMACIA: 'capsula',
  PSICOLOGIA: 'globo',
  VETERINARIA: 'perro',
  // Deporte y bienestar
  GIMNASIO: 'pesa',
  CANCHAS: 'pelota',
  ESTUDIO: 'pelotaPilates',
  // Comida y bebida
  CAFETERIA: 'taza',
  PANADERIA: 'pan',
  RESTAURANTE: 'chef',
  ROTISERIA: 'chef',
  // Comercios
  ALMACEN: 'bolsa',
  KIOSCO: 'bolsa',
  COMERCIO: 'bolsa',
  CARNICERIA: 'bolsa',
  VERDULERIA: 'bolsaVerde',
  INDUMENTARIA: 'remera',
  LIBRERIA: 'libro',
  FERRETERIA: 'tuerca',
  // Empresas y mayoristas
  DISTRIBUIDORA: 'caja',
  LOGISTICA: 'caja',
  MAYORISTA: 'caja',
  FABRICA: 'caja',
  AGENCIA: 'maletin',
  // Profesionales
  ESTUDIO_CONTABLE: 'maletin',
  ESTUDIO_JURIDICO: 'maletin',
  INMOBILIARIA: 'casa',
  // Oficios y servicios
  CONSTRUCCION: 'casco',
  LAVANDERIA: 'lavarropas',
  LIMPIEZA: 'balde',
  SERVICIO_TECNICO: 'tuerca',
  TALLER: 'tuerca',
  // Educación
  ACADEMIA: 'libro',
};

export const FORMAS_MILO = [...new Set(Object.values(POR_RUBRO)), 'base'];

export function formaDeRubro(rubro) {
  return POR_RUBRO[rubro] || 'base';
}
