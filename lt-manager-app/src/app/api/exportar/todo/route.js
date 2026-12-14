import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/exportar/todo — respaldo completo del negocio en un solo JSON
export async function GET() {
  const ctxGuard = await exigirModulo('configuracion');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;

  try {
    const [miembros, clientes, servicios, turnos, bloqueos, esperas, pagos, productos, combos, gastos, ventas, cajas, horarios, deudas, presupuestos, proveedores, compras, movimientosStock, auditorias, mensajesProgramados, movimientosPuntos, tarjetasSello, progresosSello, cierresComision, checkIns, pases, formularios] = await Promise.all([
      prisma.miembro.findMany({ where: { negocioId: negocio.id }, orderBy: { creadoEn: 'asc' } }),
      prisma.cliente.findMany({ where: { negocioId: negocio.id }, orderBy: { creadoEn: 'asc' } }),
      prisma.servicio.findMany({ where: { negocioId: negocio.id } }),
      prisma.turno.findMany({
        where: { negocioId: negocio.id },
        include: {
          cliente: true,
          servicio: true,
          profesional: { select: { id: true, rol: true, color: true } },
        },
      }),
      prisma.bloqueo.findMany({ where: { negocioId: negocio.id } }),
      prisma.listaEspera.findMany({ where: { negocioId: negocio.id }, include: { cliente: true } }),
      prisma.pago.findMany({ where: { negocioId: negocio.id } }),
      prisma.producto.findMany({ where: { negocioId: negocio.id } }),
      prisma.combo.findMany({ where: { negocioId: negocio.id }, include: { servicios: true } }),
      prisma.gasto.findMany({ where: { negocioId: negocio.id } }),
      prisma.venta.findMany({ where: { negocioId: negocio.id }, include: { items: true } }),
      prisma.caja.findMany({ where: { negocioId: negocio.id } }),
      prisma.horario.findMany({ where: { negocioId: negocio.id } }),
      prisma.deuda.findMany({ where: { negocioId: negocio.id }, include: { abonos: true } }),
      prisma.presupuesto.findMany({ where: { negocioId: negocio.id }, include: { items: true } }),
      prisma.proveedor.findMany({ where: { negocioId: negocio.id } }),
      prisma.compra.findMany({ where: { negocioId: negocio.id }, include: { items: true } }),
      prisma.movimientoStock.findMany({ where: { negocioId: negocio.id } }),
      prisma.auditoria.findMany({ where: { negocioId: negocio.id }, orderBy: { creadoEn: 'asc' } }),
      prisma.mensajeProgramado.findMany({ where: { negocioId: negocio.id } }),
      prisma.movimientoPuntos.findMany({ where: { negocioId: negocio.id } }),
      prisma.tarjetaSello.findMany({ where: { negocioId: negocio.id } }),
      prisma.progresoSello.findMany({ where: { negocioId: negocio.id } }),
      prisma.cierreComision.findMany({ where: { negocioId: negocio.id }, include: { miembro: true } }),
      prisma.checkIn.findMany({ where: { negocioId: negocio.id } }),
      prisma.pase.findMany({ where: { negocioId: negocio.id }, include: { usos: true } }),
      prisma.formulario.findMany({
        where: { negocioId: negocio.id },
        include: { preguntas: { include: { respuestas: true } } },
      }),
    ]);

    const data = {
      miembros,
      clientes,
      servicios,
      turnos,
      bloqueos,
      esperas,
      pagos,
      productos,
      combos,
      gastos,
      ventas,
      cajas,
      horarios,
      deudas,
      presupuestos,
      proveedores,
      compras,
      movimientosStock,
      auditorias,
      mensajesProgramados,
      movimientosPuntos,
      tarjetasSello,
      progresosSello,
      cierresComision,
      checkIns,
      pases,
      formularios,
    };

    return NextResponse.json(
      {
        negocio,
        exportadoEn: new Date().toISOString(),
        data,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      }
    );
  } catch (error) {
    console.error('[exportar/todo]', error);
    return NextResponse.json({ error: 'Error al generar el respaldo' }, { status: 500 });
  }
}