import prisma from '@/lib/prisma';
import { totalPago, totalVenta, VENTA_VALIDA } from '@/lib/ingresos';

// Caché en memoria del contexto: evita repetir diez consultas por cada pedido.
// Se invalida cuando el agente escribe (ver /api/ia/accion).
const CACHE = new Map();
// Corto: un cobro hecho desde su pantalla no avisa acá, y la plata no puede verse vieja.
const TTL_MS = 30 * 1000;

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
    stockBajo: [],
    deudas: 0,
    cobradoHoy: 0,
    gastosHoy: 0,
    porCobrar: 0,
    vendidoHoy: 0,
    abonosHoy: 0,
    cobradoMes: 0,
    gastosMes: 0,
    listaServicios: [],
    listaProductos: [],
    proximos: [],
    deudores: [],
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
    const deHoy = { negocioId, fecha: { gte: inicioDia, lt: finDia }, estado: { not: 'CANCELADO' } };
    contexto.turnosHoy = await prisma.turno.count({ where: deHoy });
  } catch {
    // sigue
  }

  try {
    const productos = await prisma.producto.findMany({
      where: { negocioId, stockMinimo: { gt: 0 } },
      select: { nombre: true, stock: true, stockMinimo: true },
    });
    contexto.stockBajo = productos
      .filter((p) => Number(p.stock) <= Number(p.stockMinimo))
      .slice(0, 5);
  } catch {
    // sigue
  }

  try {
    contexto.deudas = await prisma.deuda.count({ where: { negocioId, estado: 'ABIERTA' } });
  } catch {
    // sigue
  }

  try {
    const deHoy = { negocioId, fecha: { gte: inicioDia, lt: finDia } };
    const [pagos, gastos, porCobrar, ventas, abonos] = await Promise.all([
      prisma.pago.aggregate({
        _sum: { monto: true, descuento: true, propina: true },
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
      prisma.venta.findMany({ where: { ...VENTA_VALIDA, ...deHoy }, include: { items: true } }),
      prisma.deudaAbono.aggregate({ _sum: { monto: true }, where: deHoy }),
    ]);
    contexto.vendidoHoy = ventas.reduce((acc, v) => acc + totalVenta(v), 0);
    contexto.abonosHoy = abonos._sum.monto || 0;
    contexto.cobradoHoy = totalPago(pagos._sum);
    contexto.gastosHoy = gastos._sum.monto || 0;
    contexto.porCobrar = porCobrar._sum.saldo || 0;
  } catch {
    // sigue
  }

  try {
    const inicioMes = new Date(inicioDia);
    inicioMes.setDate(1);
    const delMes = { negocioId, fecha: { gte: inicioMes } };
    const [pagos, ventas, gastos, servicios, productos, proximos, deudores] = await Promise.all([
      prisma.pago.aggregate({ _sum: { monto: true, descuento: true, propina: true }, where: delMes }),
      prisma.venta.findMany({ where: { ...VENTA_VALIDA, ...delMes }, include: { items: true } }),
      prisma.gasto.aggregate({ _sum: { monto: true }, where: delMes }),
      prisma.servicio.findMany({ where: { negocioId }, select: { nombre: true, precio: true, duracion: true }, take: 40 }),
      prisma.producto.findMany({ where: { negocioId }, select: { nombre: true, precio: true, stock: true }, take: 40 }),
      prisma.turno.findMany({
        where: { negocioId, fecha: { gte: inicioDia }, estado: { not: 'CANCELADO' } },
        orderBy: { fecha: 'asc' },
        take: 20,
        select: {
          id: true,
          fecha: true,
          estado: true,
          cliente: { select: { nombre: true } },
          servicio: { select: { nombre: true } },
          pago: { select: { id: true } },
        },
      }),
      prisma.deuda.findMany({
        where: { negocioId, estado: 'ABIERTA' },
        orderBy: { saldo: 'desc' },
        take: 8,
        select: { saldo: true, cliente: { select: { nombre: true } } },
      }),
    ]);
    contexto.cobradoMes = totalPago(pagos._sum) + ventas.reduce((acc, v) => acc + totalVenta(v), 0);
    contexto.gastosMes = gastos._sum.monto || 0;
    contexto.listaServicios = servicios;
    contexto.listaProductos = productos;
    contexto.proximos = proximos;
    contexto.deudores = deudores;
  } catch {
    // sigue
  }

  return contexto;
}

const sinAcentos = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Palabras de los pedidos que no son nombres: no vale la pena buscarlas.
const RELLENO = new Set(
  ('para con una uno los las del que por hoy manana turno turnos cliente clientes agenda agendar cargar crear anotar ' +
    'anota carga cambia precio servicio producto gasto tengo hay como cuanto cual lunes martes miercoles jueves ' +
    'viernes sabado domingo').split(' ')
);

// Clientes que el pedido nombra. Se buscan por consulta en vez de mandarle al
// modelo la lista entera: menos tokens y menos datos personales afuera.
export async function clientesNombrados(negocioId, mensaje) {
  const palabras = String(mensaje)
    .split(/[^\p{L}]+/u)
    .filter((p) => p.length >= 3 && !RELLENO.has(sinAcentos(p)))
    .slice(0, 8);
  if (!palabras.length) return [];
  try {
    return await prisma.cliente.findMany({
      where: { negocioId, OR: palabras.map((p) => ({ nombre: { contains: p, mode: 'insensitive' } })) },
      select: { id: true, nombre: true },
      take: 8,
    });
  } catch {
    return [];
  }
}

const dosDig = (n) => String(n).padStart(2, '0');

export function fechaParaIA(valor) {
  const d = new Date(valor);
  return `${d.getFullYear()}-${dosDig(d.getMonth() + 1)}-${dosDig(d.getDate())} ${dosDig(d.getHours())}:${dosDig(d.getMinutes())}`;
}

// `verPlata` en false saca los totales: un empleado no los ve en el panel y
// tampoco se los tiene que contar Milo.
export function contextoATexto(c, { verPlata = true } = {}) {
  if (!c) return 'Sin datos del negocio.';

  const lineas = [];
  lineas.push(`Negocio: ${c.negocio?.nombre || 'sin nombre'} (rubro ${c.negocio?.rubro || 'sin definir'})`);
  lineas.push(`Clientes cargados: ${c.clientes}`);
  lineas.push(`Servicios: ${c.servicios}. Productos: ${c.productos}.`);
  lineas.push(`Turnos de hoy: ${c.turnosHoy}. Deudas abiertas: ${c.deudas}.`);
  if (verPlata) {
    lineas.push(
      `Hoy entraron $${Math.round(c.cobradoHoy || 0)} por turnos, $${Math.round(c.vendidoHoy || 0)} por ventas y $${Math.round(c.abonosHoy || 0)} de fiado pagado. Gastado hoy: $${Math.round(c.gastosHoy || 0)}.`
    );
    lineas.push(
      `Este mes entraron $${Math.round(c.cobradoMes || 0)} (turnos y ventas) y se gastaron $${Math.round(c.gastosMes || 0)}.`
    );
    lineas.push(`Fiado pendiente total: $${Math.round(c.porCobrar || 0)}.`);
  }
  if (c.deudores.length) {
    lineas.push(`Deben: ${c.deudores.map((d) => `${d.cliente?.nombre || 'sin nombre'} $${Math.round(d.saldo)}`).join('; ')}`);
  }
  if (c.listaServicios.length) {
    lineas.push(`Servicios: ${c.listaServicios.map((s) => `${s.nombre} $${s.precio} ${s.duracion}min`).join('; ')}`);
  }
  if (c.listaProductos.length) {
    lineas.push(`Productos: ${c.listaProductos.map((p) => `${p.nombre} $${p.precio} stock ${p.stock}`).join('; ')}`);
  }

  if (c.proximos.length) {
    lineas.push('Próximos turnos (id, fecha, cliente, servicio, estado):');
    for (const t of c.proximos) {
      lineas.push(`- ${t.id}, ${fechaParaIA(t.fecha)}, ${t.cliente?.nombre || '?'}, ${t.servicio?.nombre || '?'}, ${t.estado}${t.pago ? ', cobrado' : ''}`);
    }
  }

  if (c.stockBajo.length) {
    lineas.push('Stock bajo:');
    for (const p of c.stockBajo) lineas.push(`- ${p.nombre}: ${p.stock} (mínimo ${p.stockMinimo})`);
  }

  return lineas.join('\n');
}
