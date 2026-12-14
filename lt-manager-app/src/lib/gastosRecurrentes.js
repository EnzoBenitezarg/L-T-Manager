// Gastos recurrentes mensuales. Puro: sin Prisma, para poder testearlo.
//
// Se guarda qué ítems ya se cargaron en el mes (`recurrentesAplicados`) y no un
// simple "este mes ya corrió": con eso, un gasto del día 15 se perdía si el del
// día 1 ya se había aplicado.

const ZONA = 'America/Argentina/Buenos_Aires';

export function fechaArgentina(ahora = new Date()) {
  const [anio, mes, dia] = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(ahora)
    .split('-')
    .map(Number);
  return { anio, mes, dia };
}

export function claveMes({ anio, mes }) {
  return `${anio}-${String(mes).padStart(2, '0')}`;
}

// Ítems que ya deberían estar cargados este mes y no lo están, junto con el
// marcador a guardar para no repetirlos.
export function recurrentesPendientes(config, fecha) {
  const mes = claveMes(fecha);
  const previo = config?.recurrentesAplicados;
  const hechos = previo?.mes === mes && Array.isArray(previo.ids) ? previo.ids : [];
  const pendientes = (config?.gastosRecurrentes || []).filter(
    (item) => Number(item.diaMes) <= fecha.dia && !hechos.includes(item.id)
  );
  return { pendientes, marcador: { mes, ids: [...hechos, ...pendientes.map((i) => i.id)] } };
}

// 'YYYY-MM-DD' del próximo gasto que se va a cargar, o null si no hay ninguno.
export function proximaAplicacion(items, fecha) {
  const dias = (items || [])
    .map((i) => Number(i.diaMes))
    .filter((d) => Number.isInteger(d) && d >= 1 && d <= 28)
    .sort((a, b) => a - b);
  if (dias.length === 0) return null;
  const este = dias.find((d) => d >= fecha.dia);
  if (este) return `${claveMes(fecha)}-${String(este).padStart(2, '0')}`;
  const siguiente =
    fecha.mes === 12 ? { anio: fecha.anio + 1, mes: 1 } : { anio: fecha.anio, mes: fecha.mes + 1 };
  return `${claveMes(siguiente)}-${String(dias[0]).padStart(2, '0')}`;
}
