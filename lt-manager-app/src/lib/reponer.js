// Sugerencia de reposición (Tarea 15 del plan de funciones).
// No crea la compra: devuelve qué falta y cuánto pedir, para que el formulario
// de compras lo precargue y el usuario confirme. Así no se toca stock por error.

// `cantidad` = lo necesario para volver al doble del mínimo (mínimo 1 unidad).
export function itemsSugeridos(productos) {
  const items = [];
  for (const p of productos || []) {
    const stock = Number(p.stock) || 0;
    const minimo = Number(p.stockMinimo) || 0;
    if (minimo <= 0) continue;
    if (stock > minimo) continue;
    const objetivo = Math.max(minimo * 2, minimo + 1);
    const cantidad = Math.max(1, Math.ceil(objetivo - stock));
    items.push({
      productoId: p.id,
      nombre: p.nombre,
      stock,
      stockMinimo: minimo,
      cantidad,
      costoEstimado: Number(p.precio) * cantidad,
    });
  }
  return items.sort((a, b) => a.stock / a.stockMinimo - b.stock / b.stockMinimo);
}
