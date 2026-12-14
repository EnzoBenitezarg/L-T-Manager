// Arma la serie del gráfico de caja. Hasta 45 días va una columna por día;
// en rangos más largos se agrupa por semana (90 columnas finitas no se leen).
// Las semanas se cuentan desde el último día hacia atrás, así la última
// columna siempre termina en el último día del rango (normalmente, hoy).

export const DIAS_MAX_DIARIO = 45;

export function serieCaja(datos) {
  const dias = datos.map((d) => ({ etiqueta: d.etiqueta, valor: Number(d.valor) || 0 }));
  const total = dias.reduce((acc, d) => acc + d.valor, 0);

  if (dias.length <= DIAS_MAX_DIARIO) {
    return { semanal: false, serie: dias, total, promedio: dias.length ? Math.round(total / dias.length) : 0 };
  }

  const serie = [];
  for (let fin = dias.length; fin > 0; fin -= 7) {
    const tramo = dias.slice(Math.max(0, fin - 7), fin);
    serie.unshift({
      etiqueta: tramo[0].etiqueta,
      hasta: tramo[tramo.length - 1].etiqueta,
      valor: tramo.reduce((acc, d) => acc + d.valor, 0),
      dias: tramo.length,
    });
  }
  // Promedio de una semana completa: la primera puede ser más corta.
  return { semanal: true, serie, total, promedio: Math.round((total / dias.length) * 7) };
}
