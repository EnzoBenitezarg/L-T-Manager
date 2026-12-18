// Un id que llega del navegador nunca se guarda sin comprobar de quién es: si es
// de otro negocio, el `include` de la siguiente lectura mostraría sus datos.
// Devuelve el id (o null si no mandaron ninguno) y `false` si no es de este negocio.
export async function idDelNegocio(modelo, id, negocioId) {
  if (id == null || id === '' || Number(id) === 0) return null;
  const numero = Number(id);
  if (!Number.isInteger(numero)) return false;
  const fila = await modelo.findFirst({ where: { id: numero, negocioId }, select: { id: true } });
  return fila ? numero : false;
}
