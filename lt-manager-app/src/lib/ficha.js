export const FICHA_CAMPOS = {
  BARBERIA: ['Tipo de cabello', 'Alergias', 'Productos que usa', 'Preferencia de corte'],
  ESTETICA: ['Tipo de piel', 'Alergias', 'Tratamientos previos', 'Productos que usa'],
  GIMNASIO: ['Altura', 'Peso actual', 'Objetivo', 'Lesiones', 'Plan actual'],
  LAVANDERIA: ['Prendas frecuentes', 'Recomendaciones'],
  RESTAURANTE: ['Comidas favoritas', 'Alergias en alimentos', 'Mesa preferida'],
};

export function camposFicha(rubro) {
  return FICHA_CAMPOS[rubro] || null;
}

export const ETIQUETAS_SUG = ['VIP', 'Nuevo', 'Habitual', 'Deudor', 'Referido', 'Mayorista'];

export function serializarFicha({ datos, nota }) {
  return JSON.stringify({ __ficha__: 1, datos: datos || {}, nota: nota || '' });
}

export function parsearFicha(notas) {
  if (notas && notas.startsWith('{')) {
    try {
      const parsed = JSON.parse(notas);
      if (parsed && typeof parsed === 'object' && parsed.__ficha__) {
        return { esFicha: true, datos: parsed.datos || {}, nota: parsed.nota || '' };
      }
    } catch {}
  }
  return { esFicha: false, datos: null, nota: notas || '' };
}

export function puntosPorPeso(configNegocio) {
  try {
    const config = configNegocio ? JSON.parse(configNegocio) : null;
    const val = Number(config?.puntosPorPeso);
    if (Number.isFinite(val) && val > 0) return val;
  } catch {}
  return 100;
}