// Cuenta de demostración: solo existe si el entorno la habilita.
// En producción queda apagada salvo que se ponga DEMO_ENABLED=1 a propósito.
export function demoHabilitada() {
  if (process.env.DEMO_ENABLED === '1') return true;
  if (process.env.DEMO_ENABLED === '0') return false;
  return process.env.NODE_ENV !== 'production';
}

export function emailDemo() {
  return process.env.DEMO_EMAIL || 'demo@ltmanager.com';
}

// Días de calendario entre el último cobro y hoy (0 si está al día).
export function diasDeAtraso(ultimo, ahora = new Date()) {
  if (!ultimo) return 0;
  const a = new Date(ultimo);
  const b = new Date(ahora);
  a.setHours(12, 0, 0, 0);
  b.setHours(12, 0, 0, 0);
  return Math.max(0, Math.round((b - a) / 86400000));
}
