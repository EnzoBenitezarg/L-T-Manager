// Cuotas del mes (Tarea 12 del plan de funciones).
// Agrega membresías de un período para el tablero del gimnasio.

function inicioDelDia(fecha) {
  const d = new Date(fecha);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

// `membresias` son filas de Membresia del período pedido (o de varios: se filtra).
export function cuotasDelMes(membresias, periodo, hoy = new Date()) {
  const delMes = (membresias || []).filter((m) => m.periodo === periodo);
  const corte = inicioDelDia(hoy);
  let cobradas = 0;
  let vencidas = 0;
  let pendientes = 0;

  for (const m of delMes) {
    if (m.pagoId) {
      cobradas += 1;
      continue;
    }
    if (new Date(m.vence).getTime() < corte) vencidas += 1;
    else pendientes += 1;
  }

  const total = delMes.length;
  return {
    total,
    cobradas,
    vencidas,
    pendientes,
    porcentajeCobrado: total ? Math.round((cobradas / total) * 100) : 0,
  };
}
