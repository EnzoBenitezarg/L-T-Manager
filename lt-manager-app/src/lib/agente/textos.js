// Cómo escribe Milo plata, fechas y cantidades. Puro: sin base, se testea solo.

export const plata = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-AR')}`;
export const dos = (n) => String(n).padStart(2, '0');
export const diaCorto = (f) => {
  const d = new Date(f);
  return `${d.toLocaleDateString('es-AR', { weekday: 'short' })} ${dos(d.getDate())}/${dos(d.getMonth() + 1)}`;
};
export const diaLargo = (f) => {
  const d = new Date(f);
  return `${d.toLocaleDateString('es-AR', { weekday: 'long' })} ${dos(d.getDate())}/${dos(d.getMonth() + 1)}`;
};
export const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Arma el texto de comisiones. Pura: se testea sin base. */
export function textoComisiones(pendientes, nombre = null) {
  const sinAcentos = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const buscado = nombre ? sinAcentos(nombre).trim() : '';
  const lista = buscado ? pendientes.filter((p) => sinAcentos(p.nombre).includes(buscado)) : pendientes;
  if (!lista.length) {
    return {
      texto: buscado ? `No hay comisiones pendientes para «${nombre}».` : 'No hay comisiones pendientes: está todo pagado.',
      cantidad: 0,
      total: 0,
    };
  }
  const total = lista.reduce((a, p) => a + p.comision, 0);
  const linea = (p) =>
    `${p.nombre}: ${plata(p.comision)} por ${cuantos(p.cantidad, 'cobro', 'cobros')} desde el ${diaCorto(p.desde)}${
      p.propina > 0 ? `, más ${plata(p.propina)} de propinas` : ''
    }`;
  if (lista.length === 1) return { texto: `Le debes a ${linea(lista[0])}.`, cantidad: 1, total };
  return {
    texto: `Debes ${plata(total)} de comisiones:\n${lista.map((p) => `- ${linea(p)}`).join('\n')}`,
    cantidad: lista.length,
    total,
  };
}
