import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { VENTA_VALIDA } from '@/lib/ingresos';
import { exigirAdmin } from '@/lib/apiSegura';

// GET /api/exportar/contable?mes=YYYY-MM
// Planilla del mes para el contador: ingresos y egresos con IVA estimado.
export async function GET(request) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;

  const url = new URL(request.url);
  const mes = /^\d{4}-\d{2}$/.test(url.searchParams.get('mes') || '')
    ? url.searchParams.get('mes')
    : new Date().toISOString().slice(0, 7);

  const desde = new Date(`${mes}-01T00:00:00`);
  const hasta = new Date(desde);
  hasta.setMonth(hasta.getMonth() + 1);

  const [pagos, ventas, abonos, gastos] = await Promise.all([
    prisma.pago.findMany({
      where: { negocioId: negocio.id, fecha: { gte: desde, lt: hasta } },
      include: { turno: { include: { servicio: { select: { nombre: true, iva: true } } } } },
    }),
    prisma.venta.findMany({
      where: { ...VENTA_VALIDA, negocioId: negocio.id, fecha: { gte: desde, lt: hasta } },
      include: { items: { include: { producto: { select: { iva: true } } } } },
    }),
    prisma.deudaAbono.findMany({
      where: { negocioId: negocio.id, fecha: { gte: desde, lt: hasta } },
      include: { deuda: { select: { concepto: true } } },
    }),
    prisma.gasto.findMany({
      where: { negocioId: negocio.id, fecha: { gte: desde, lt: hasta } },
    }),
  ]);

  const filas = [];

  const ivaDe = (importe, alicuota) => {
    const a = Number(alicuota) || 0;
    if (!a) return 0;
    return Math.round((importe - importe / (1 + a / 100)) * 100) / 100;
  };

  for (const p of pagos) {
    const bruto = Number(p.monto) + (Number(p.propina) || 0);
    const neto = Math.max(0, bruto - Number(p.descuento || 0));
    const alicuota = Number(p.turno?.servicio?.iva) || 0;
    filas.push({
      fecha: p.fecha,
      tipo: 'Ingreso',
      concepto: `Turno: ${p.turno?.servicio?.nombre || 'servicio'}`,
      metodo: p.metodo || 'EFECTIVO',
      importe: neto,
      iva: ivaDe(neto, alicuota),
      total: neto,
    });
  }

  for (const v of ventas) {
    for (const it of v.items) {
      const bruto = Number(it.cantidad) * Number(it.precio);
      const desc = Math.max(0, Math.min(100, Number(it.descuento) || 0));
      const neto = Math.round(bruto * (1 - desc / 100) * 100) / 100;
      const alicuota = Number(it.producto?.iva) || 0;
      filas.push({
        fecha: v.fecha,
        tipo: 'Ingreso',
        concepto: `Venta: ${it.nombre}`,
        metodo: v.metodo || 'EFECTIVO',
        importe: neto,
        iva: ivaDe(neto, alicuota),
        total: neto,
      });
    }
  }

  for (const a of abonos) {
    const neto = Number(a.monto);
    filas.push({
      fecha: a.fecha,
      tipo: 'Ingreso',
      concepto: `Abono fiado: ${a.deuda?.concepto || ''}`.trim(),
      metodo: a.metodo || 'EFECTIVO',
      importe: neto,
      iva: 0,
      total: neto,
    });
  }

  for (const g of gastos) {
    const neto = Number(g.monto);
    filas.push({
      fecha: g.fecha,
      tipo: 'Egreso',
      concepto: `Gasto: ${g.concepto}`,
      metodo: '—',
      importe: -neto,
      iva: 0,
      total: -neto,
    });
  }

  filas.sort((a, b) => new Date(a.fecha) - new Date(b.fecha));

  const escapar = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lineas = [
    ['Fecha', 'Tipo', 'Concepto', 'Método', 'Importe', 'IVA estimado', 'Total'].map(escapar).join(';'),
    ...filas.map((f) =>
      [
        new Date(f.fecha).toISOString().slice(0, 10),
        f.tipo,
        f.concepto,
        f.metodo,
        f.importe.toFixed(2),
        f.iva.toFixed(2),
        f.total.toFixed(2),
      ]
        .map(escapar)
        .join(';')
    ),
  ];

  const csv = `\uFEFF${lineas.join('\r\n')}`;

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="contable-${mes}.csv"`,
    },
  });
}
