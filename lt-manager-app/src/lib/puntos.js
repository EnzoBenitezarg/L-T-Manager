/**
 * Lógica de Fidelización (Puntos y Tiers) — B&T Manager
 */

export const TIERS = {
  BRONCE: 'Bronce',
  PLATA: 'Plata',
  ORO: 'Oro',
};

export const DEFAULTS_PUNTOS = {
  puntosPorPeso: 100, // 1 punto cada $100
  valorPunto: 0.5,    // Cada punto equivale a $0.50 de descuento
  tierBronce: 0,
  tierPlata: 500,
  tierOro: 2000,
};

/**
 * Determina el tier de fidelización del cliente según sus puntos acumulados
 */
export function getTier(puntos = 0, config = {}) {
  const pts = Math.max(0, Number(puntos) || 0);
  const minPlata = Number(config?.tierPlata) || DEFAULTS_PUNTOS.tierPlata;
  const minOro = Number(config?.tierOro) || DEFAULTS_PUNTOS.tierOro;

  if (pts >= minOro) {
    return {
      nombre: TIERS.ORO,
      color: 'accent',
      minPuntos: minOro,
      siguienteTier: null,
      minSiguiente: null,
      puntosFaltantes: 0,
      progresoPct: 100,
    };
  }

  if (pts >= minPlata) {
    const rango = minOro - minPlata;
    const progreso = pts - minPlata;
    const pct = Math.min(100, Math.round((progreso / rango) * 100));
    return {
      nombre: TIERS.PLATA,
      color: 'navy',
      minPuntos: minPlata,
      siguienteTier: TIERS.ORO,
      minSiguiente: minOro,
      puntosFaltantes: minOro - pts,
      progresoPct: pct,
    };
  }

  const pct = Math.min(100, Math.round((pts / minPlata) * 100));
  return {
    nombre: TIERS.BRONCE,
    color: 'yellow',
    minPuntos: 0,
    siguienteTier: TIERS.PLATA,
    minSiguiente: minPlata,
    puntosFaltantes: minPlata - pts,
    progresoPct: pct,
  };
}

/**
 * Calcula los puntos que otorga un monto abonado
 */
export function calcularPuntosGanados(monto = 0, config = {}) {
  const montoNum = Math.max(0, Number(monto) || 0);
  const ratio = Number(config?.puntosPorPeso) || DEFAULTS_PUNTOS.puntosPorPeso;
  if (ratio <= 0 || montoNum <= 0) return 0;
  return Math.floor(montoNum / ratio);
}

/**
 * Calcula el valor en pesos ($) del canje de puntos
 */
export function calcularDescuentoPorPuntos(puntosACanjear = 0, config = {}) {
  const pts = Math.max(0, Number(puntosACanjear) || 0);
  const valor = Number(config?.valorPunto) || DEFAULTS_PUNTOS.valorPunto;
  return Math.round(pts * valor * 100) / 100;
}

/**
 * Calcula el máximo de puntos que se pueden canjear para un monto dado
 */
export function calcularPuntosMaximosCanjeables(montoTotal = 0, puntosDisponibles = 0, config = {}) {
  const monto = Math.max(0, Number(montoTotal) || 0);
  const disponibles = Math.max(0, Number(puntosDisponibles) || 0);
  const valor = Number(config?.valorPunto) || DEFAULTS_PUNTOS.valorPunto;

  if (valor <= 0 || monto <= 0 || disponibles <= 0) return 0;
  const puntosNecesariosParaTotal = Math.ceil(monto / valor);
  return Math.min(disponibles, puntosNecesariosParaTotal);
}
