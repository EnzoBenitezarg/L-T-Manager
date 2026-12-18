const DEFAULTS = {
  puntosPorPeso: 100,
  valorPunto: 0.5,
  tierPlata: 500,
  tierOro: 2000,
  fidelizacionActiva: true,
  recordatorioHorasAntes: 24,
  branding: { color: '#0f5b47', zona: '', sobreTexto: '' },
  gastosRecurrentes: [],
  automatizaciones: {
    recordatorios: { activo: false, cuando: 1 }, // cuando = cantidad de días antes
    parteDiario: { activo: false, hora: '19:00' },
    cierreCaja: { activo: false, hora: '21:00' },
    cumpleanios: { activo: false },
    reactivacion: { activo: false, dias: 30 },
    ofertaCancelacion: { activo: false, horizonteDias: 7 },
  },
  notificaciones: { telefono: '', horaParteDiario: '19:00', horaCierre: '21:00' },
  fiados: { topeDefault: null, recargoMoraPorciento: 0, diasGracia: 0 },
  cancelaciones: { sePierdeSenia: false, horasLimite: 6 },
  ultimosJobs: {},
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
  const horasAntes = Number(original.recordatorioHorasAntes);
  const brandingCrudo =
    original.branding && typeof original.branding === 'object' && !Array.isArray(original.branding)
      ? original.branding
      : {};

  const automatizaciones = { ...DEFAULTS.automatizaciones };
  for (const key of Object.keys(DEFAULTS.automatizaciones)) {
    const incoming = original.automatizaciones?.[key];
    if (incoming && typeof incoming === 'object') {
      automatizaciones[key] = { ...DEFAULTS.automatizaciones[key], ...incoming };
    } else if (incoming === true) {
      automatizaciones[key] = { ...DEFAULTS.automatizaciones[key], activo: true };
    }
  }

  const notificaciones = { ...DEFAULTS.notificaciones, ...(original.notificaciones || {}) };
  const ultimosJobs = original.ultimosJobs && typeof original.ultimosJobs === 'object' ? original.ultimosJobs : {};
  const fiados = { ...DEFAULTS.fiados, ...(original.fiados || {}) };
  const cancelaciones = { ...DEFAULTS.cancelaciones, ...(original.cancelaciones || {}) };

  return {
    ...original,
    puntosPorPeso: Number.isFinite(puntos) ? puntos : DEFAULTS.puntosPorPeso,
    valorPunto: Number.isFinite(Number(original.valorPunto)) ? Number(original.valorPunto) : DEFAULTS.valorPunto,
    tierPlata: Number.isFinite(Number(original.tierPlata)) ? Number(original.tierPlata) : DEFAULTS.tierPlata,
    tierOro: Number.isFinite(Number(original.tierOro)) ? Number(original.tierOro) : DEFAULTS.tierOro,
    fidelizacionActiva: original.fidelizacionActiva !== undefined ? Boolean(original.fidelizacionActiva) : DEFAULTS.fidelizacionActiva,
    recordatorioHorasAntes:
      Number.isFinite(horasAntes) && horasAntes > 0 && horasAntes <= 720
        ? horasAntes
        : DEFAULTS.recordatorioHorasAntes,
    branding: { ...DEFAULTS.branding, ...brandingCrudo },
    gastosRecurrentes: Array.isArray(original.gastosRecurrentes)
      ? original.gastosRecurrentes
      : DEFAULTS.gastosRecurrentes,
    automatizaciones,
    notificaciones,
    fiados,
    cancelaciones,
    ultimosJobs,
  };
}

// Lo que el navegador puede cambiar por la ruta general de ajustes. Reservas y
// página pública son del dueño; ultimosJobs lo escribe solo el servidor.
export function configEditable(entrada, esDuenio) {
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) return {};
  const { reservas, pagina, ultimosJobs, ...resto } = entrada;
  if (!esDuenio) return resto;
  return { ...resto, ...(reservas !== undefined && { reservas }), ...(pagina !== undefined && { pagina }) };
}

export function serializarConfig(obj) {
  return JSON.stringify(obj);
}

export function zonaDe(obj) {
  return obj?.branding?.zona || '';
}