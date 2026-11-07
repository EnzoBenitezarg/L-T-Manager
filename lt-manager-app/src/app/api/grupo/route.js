import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getUsuario, negociosDelUsuario } from '@/lib/auth';

// Resumen consolidado de un negocio para el dashboard de grupo.
// Se corre en paralelo por negocio (pocos negocios por cuenta) y cada pieza
// usa agregación/suma en la query, sin traer listas enteras salvo cuando
// la suma depende de un join (ventas = items precio*cantidad).
function resumenNegocio(negocio) {
  const hoy = new Date();
  const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1);
  const limiteVenc = new Date(hoy);
  limiteVenc.setDate(limiteVenc.getDate() + 30);

  return Promise.all([
    // Ingresos del mes: suma de Pagos (monto + propina)
    prisma.pago.aggregate({
      where: { negocioId: negocio.id, fecha: { gte: inicioMes, lt: finMes } },
      _sum: { monto: true, propina: true },
    }),
    // Ventas del mes: suma de Venta sin anular (items precio*cantidad)
    prisma.venta.findMany({
      where: { negocioId: negocio.id, anulado: false, fecha: { gte: inicioMes, lt: finMes } },
      select: { items: { select: { cantidad: true, precio: true } } },
    }),
    // Deudores: saldo de deudas ABIERTAS
    prisma.deuda.aggregate({
      where: { negocioId: negocio.id, estado: 'ABIERTA' },
      _sum: { saldo: true },
    }),
    // Productos para alertas (stock bajo + vencimientos)
    prisma.producto.findMany({
      where: {
        negocioId: negocio.id,
        OR: [{ stockMinimo: { gt: 0 } }, { vencimiento: { not: null } }],
      },
      select: { stock: true, stockMinimo: true, vencimiento: true },
    }),
    // Feedback NUEVO (tickets de soporte sin responder)
    prisma.feedback.count({ where: { negocioId: negocio.id, estado: 'NUEVO' } }),
    // Cajas abiertas para hoy que nunca se cerraron (conteoReal null)
    prisma.caja.count({ where: { negocioId: negocio.id, conteoReal: null } }),
    // Turnos de hoy (para el comparativo entre locales)
    prisma.turno.count({
      where: {
        negocioId: negocio.id,
        fecha: {
          gte: new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()),
          lt: new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1),
        },
      },
    }),
  ]).then(([pagosSum, ventas, deudasSum, productos, feedbackNuevo, cajasSinCerrar, turnosHoy]) => {
    const ingresosMes =
      Math.round(((pagosSum._sum.monto || 0) + (pagosSum._sum.propina || 0)) * 100) / 100;
    const ventasMes =
      Math.round(
        ventas.reduce(
          (suma, v) => suma + v.items.reduce((s, it) => s + (Number(it.cantidad) || 0) * (Number(it.precio) || 0), 0),
          0
        ) * 100
      ) / 100;
    const deudoresTotal = Math.round((deudasSum._sum.saldo || 0) * 100) / 100;
    const stockBajo = productos.filter((p) => p.stockMinimo > 0 && p.stock <= p.stockMinimo).length;
    const vencimientos = productos.filter((p) => p.vencimiento && p.vencimiento < limiteVenc).length;
    const alertas = { stockBajo, vencimientos, feedbackNuevo, cajasSinCerrar };
    alertas.total = stockBajo + vencimientos + feedbackNuevo + cajasSinCerrar;
    return {
      id: negocio.id,
      nombre: negocio.nombre,
      rubro: negocio.rubro,
      logo: negocio.logo,
      ingresosMes,
      ventasMes,
      deudoresTotal,
      turnosHoy,
      alertas,
    };
  });
}

// GET /api/grupo — resumen consolidado de todos los negocios del usuario
export async function GET() {
  const usuario = await getUsuario();
  if (!usuario) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  try {
    const negocios = negociosDelUsuario(usuario);
    if (negocios.length === 0) return NextResponse.json({ negocios: [] });

    const titulares = new Set((usuario.negocios || []).map((n) => n.id));
    const rolMiembro = new Map((usuario.miembros || []).map((m) => [m.negocioId, m.rol]));

    const resumenes = await Promise.all(negocios.map((n) => resumenNegocio(n)));
    const negociosResumen = resumenes.map((r) => ({
      ...r,
      esDueño: titulares.has(r.id),
      rolMiembro: rolMiembro.get(r.id) || null,
    }));

    return NextResponse.json({ negocios: negociosResumen });
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener el resumen del grupo' }, { status: 500 });
  }
}