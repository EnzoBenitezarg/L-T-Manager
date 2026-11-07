import prisma from '@/lib/prisma';

// Caché en memoria del contexto: evita repetir diez consultas por cada pedido.
// Se invalida cuando el agente escribe (ver /api/agente/lote).
const CACHE = new Map();
const TTL_MS = 5 * 60 * 1000;

export function invalidarContexto(negocioId) {
  CACHE.delete(negocioId);
}

export async function construirContexto(negocioId) {
  const guardado = CACHE.get(negocioId);
  if (guardado && guardado.expira > Date.now()) return guardado.datos;

  const datos = await construir(negocioId);
  CACHE.set(negocioId, { datos, expira: Date.now() + TTL_MS });
  return datos;
}

// Contexto compacto del negocio para el bichito. Solo campos estables del schema.
// Si una consulta falla, el resto sigue: el agente prefiere contexto parcial a ninguno.
async function construir(negocioId) {
  const inicioDia = new Date();
  inicioDia.setHours(0, 0, 0, 0);
  const finDia = new Date(inicioDia);
  finDia.setDate(finDia.getDate() + 1);

  const contexto = {
    negocio: null,
    clientes: 0,
    servicios: 0,
    productos: 0,
    turnosHoy: 0,
    turnos: [],
    stockBajo: [],
    deudas: 0,
    cobradoHoy: 0,
    gastosHoy: 0,
    porCobrar: 0,
  };

  try {
    contexto.negocio = await prisma.negocio.findUnique({
      where: { id: negocioId },
      select: { nombre: true, rubro: true },
    });
  } catch {
    // sigue sin nombre
  }

  try {
    const [clientes, servicios, productos] = await Promise.all([
      prisma.cliente.count({ where: { negocioId } }),
      prisma.servicio.count({ where: { negocioId } }),
      prisma.producto.count({ where: { negocioId } }),
    ]);
    contexto.clientes = clientes;
    contexto.servicios = servicios;
    contexto.productos = productos;
  } catch {
    // sigue
  }

  try {
    const turnos = await prisma.turno.findMany({
      where: { negocioId, fecha: { gte: inicioDia, lt: finDia } },
      orderBy: { fecha: 'asc' },
      take: 6,
      select: {
        fecha: true,
        estado: true,
        cliente: { select: { nombre: true } },
        servicio: { select: { nombre: true } },
      },
    });
    contexto.turnosHoy = turnos.length;
    contexto.turnos = turnos.map((t) => ({
      hora: new Date(t.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }),
      estado: t.estado,
      cliente: t.cliente?.nombre || 'sin cliente',
      servicio: t.servicio?.nombre || 'sin servicio',
    }));
  } catch {
    // sigue
  }

  try {
    const productos = await prisma.producto.findMany({
      where: { negocioId },
      take: 60,
      select: { nombre: true, stock: true, stockMinimo: true },
    });
    contexto.stockBajo = productos
      .filter((p) => Number(p.stock) <= Number(p.stockMinimo))
      .slice(0, 5);
  } catch {
    // sigue
  }

  try {
    contexto.deudas = await prisma.deuda.count({ where: { negocioId } });
  } catch {
    // sigue
  }

  try {
    const [pagos, gastos, porCobrar] = await Promise.all([
      prisma.pago.aggregate({
        _sum: { monto: true },
        where: { negocioId, fecha: { gte: inicioDia, lt: finDia } },
      }),
      prisma.gasto.aggregate({
        _sum: { monto: true },
        where: { negocioId, fecha: { gte: inicioDia, lt: finDia } },
      }),
      prisma.deuda.aggregate({
        _sum: { saldo: true },
        where: { negocioId, estado: 'ABIERTA' },
      }),
    ]);
    contexto.cobradoHoy = pagos._sum.monto || 0;
    contexto.gastosHoy = gastos._sum.monto || 0;
    contexto.porCobrar = porCobrar._sum.saldo || 0;
  } catch {
    // sigue
  }

  return contexto;
}

export function contextoATexto(c) {
  if (!c) return 'Sin datos del negocio.';

  const lineas = [];
  lineas.push(`Negocio: ${c.negocio?.nombre || 'sin nombre'} (rubro ${c.negocio?.rubro || 'sin definir'})`);
  lineas.push(`Clientes cargados: ${c.clientes}`);
  lineas.push(`Servicios: ${c.servicios}. Productos: ${c.productos}.`);
  lineas.push(`Turnos de hoy: ${c.turnosHoy}. Deudas abiertas: ${c.deudas}.`);
  lineas.push(
    `Cobrado hoy: $${Math.round(c.cobradoHoy || 0)}. Gastado hoy: $${Math.round(c.gastosHoy || 0)}.`
  );
  lineas.push(`Fiado pendiente total: $${Math.round(c.porCobrar || 0)}.`);

  if (c.turnos.length) {
    lineas.push('Agenda de hoy:');
    for (const t of c.turnos) lineas.push(`- ${t.hora} ${t.cliente} · ${t.servicio} · ${t.estado}`);
  }

  if (c.stockBajo.length) {
    lineas.push('Stock bajo:');
    for (const p of c.stockBajo) lineas.push(`- ${p.nombre}: ${p.stock} (mínimo ${p.stockMinimo})`);
  }

  return lineas.join('\n');
}
