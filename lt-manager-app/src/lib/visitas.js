// Cada cuánto viene un cliente, en días. Puro: sin base ni fecha de hoy.
// Usa la mediana de los ratos entre visitas: un parate largo no cambia la cuenta.
// Con menos de 3 visitas no hay costumbre todavía: null.
export function cadaCuantosDias(fechas = []) {
  const dias = [...new Set(fechas.map((f) => new Date(f).setHours(0, 0, 0, 0)))].sort((a, b) => a - b);
  if (dias.length < 3) return null;
  const ratos = dias.slice(1).map((d, i) => Math.round((d - dias[i]) / 864e5)).sort((a, b) => a - b);
  return ratos[Math.floor((ratos.length - 1) / 2)];
}

export function textoCada(dias) {
  if (!dias) return null;
  if (dias < 11) return dias === 1 ? 'todos los días' : dias === 7 ? 'cada semana' : `cada ${dias} días`;
  if (dias < 25) return `cada ${Math.round(dias / 7)} semanas`;
  const meses = Math.round(dias / 30);
  return meses <= 1 ? 'una vez por mes' : `cada ${meses} meses`;
}
