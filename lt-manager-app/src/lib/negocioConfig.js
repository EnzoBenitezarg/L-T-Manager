const DEFAULTS = {
  puntosPorPeso: 100,
  branding: { color: '#7c5cff', zona: '', sobreTexto: '' },
  gastosRecurrentes: [],
  recurrentesAplicado: '',
};

export function parseConfig(configStr) {
  let original = {};
  if (typeof configStr === 'string' && configStr) {
    try {
      const parsed = JSON.parse(configStr);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) original = parsed;
    } catch {}
  }

  const puntos = Number(original.puntosPorPeso);
  const brandingCrudo =
    original.branding && typeof original.branding === 'object' && !Array.isArray(original.branding)
      ? original.branding
      : {};

  return {
    ...original,
    puntosPorPeso: Number.isFinite(puntos) ? puntos : DEFAULTS.puntosPorPeso,
    branding: { ...DEFAULTS.branding, ...brandingCrudo },
    gastosRecurrentes: Array.isArray(original.gastosRecurrentes)
      ? original.gastosRecurrentes
      : DEFAULTS.gastosRecurrentes,
    recurrentesAplicado:
      typeof original.recurrentesAplicado === 'string'
        ? original.recurrentesAplicado
        : DEFAULTS.recurrentesAplicado,
  };
}

export function serializarConfig(obj) {
  return JSON.stringify(obj);
}

export function zonaDe(obj) {
  return obj?.branding?.zona || '';
}