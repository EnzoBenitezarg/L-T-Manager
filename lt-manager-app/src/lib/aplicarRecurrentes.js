import prisma from './prisma';
import { parseConfig, serializarConfig } from './negocioConfig';
import { fechaArgentina, recurrentesPendientes } from './gastosRecurrentes';

// Carga los gastos recurrentes que ya vencieron este mes. Devuelve cuántos creó.
// El updateMany condicionado a la config leída evita que dos pedidos simultáneos
// carguen el mismo gasto dos veces: solo uno encuentra la config sin tocar.
export async function aplicarRecurrentes(negocio) {
  const config = parseConfig(negocio.config);
  const { pendientes, marcador } = recurrentesPendientes(config, fechaArgentina());
  if (pendientes.length === 0) return 0;

  return prisma.$transaction(async (tx) => {
    const tomado = await tx.negocio.updateMany({
      where: { id: negocio.id, config: negocio.config },
      data: { config: serializarConfig({ ...config, recurrentesAplicados: marcador }) },
    });
    if (tomado.count === 0) return 0;

    await tx.gasto.createMany({
      data: pendientes.map((item) => ({
        concepto: String(item.concepto),
        monto: Number(item.monto),
        categoria: item.categoria ? String(item.categoria) : null,
        negocioId: negocio.id,
      })),
    });
    return pendientes.length;
  });
}
