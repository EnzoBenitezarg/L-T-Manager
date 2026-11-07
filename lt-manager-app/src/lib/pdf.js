import { jsPDF } from 'jspdf';

const AZUL = [29, 27, 46];
const ACENTO = [124, 92, 255];
const GRIS = [109, 106, 128];
const BORDE = [229, 226, 242];
const CEBRA = [247, 246, 252];

const plata = (n) =>
  '$' + Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fecha = (d) => new Date(d).toLocaleDateString('es-AR');

let negocioCache = null;

// Datos del negocio para el encabezado de los PDF (se cachea por sesión de pestaña).
export async function datosNegocio() {
  if (negocioCache) return negocioCache;
  try {
    const res = await fetch('/api/negocios/activo');
    if (res.ok) {
      const d = await res.json();
      let telefono = '';
      try {
        telefono = JSON.parse(d.negocio?.config || '{}')?.notificaciones?.telefono || '';
      } catch {
        telefono = '';
      }
      negocioCache = {
        nombre: d.negocio?.nombre || 'Mi negocio',
        email: d.usuario?.email || '',
        telefono,
        logo: d.negocio?.logo || null,
      };
    }
  } catch {
    negocioCache = null;
  }
  return negocioCache || { nombre: 'Mi negocio' };
}

function encabezado(doc, negocio, titulo, sub) {
  const W = doc.internal.pageSize.getWidth();
  const M = 16;
  let y = 20;

  doc.setFillColor(...ACENTO);
  doc.roundedRect(M, y - 7, 11, 11, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text((negocio.nombre || 'L').trim().charAt(0).toUpperCase(), M + 5.5, y + 0.5, { align: 'center' });

  doc.setTextColor(...AZUL);
  doc.setFontSize(15);
  doc.text(negocio.nombre || 'Mi negocio', M + 16, y - 1);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...GRIS);
  const contacto = [negocio.telefono, negocio.email].filter(Boolean).join('  ·  ');
  if (contacto) doc.text(contacto, M + 16, y + 4);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...AZUL);
  doc.text(titulo, W - M, y - 1, { align: 'right' });
  if (sub) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...GRIS);
    doc.text(sub, W - M, y + 4, { align: 'right' });
  }

  y += 14;
  doc.setDrawColor(...BORDE);
  doc.line(M, y, W - M, y);
  return { W, M, y: y + 8 };
}

function tabla(doc, W, M, y, columnas, filas) {
  const ancho = W - M * 2;
  doc.setFillColor(...AZUL);
  doc.rect(M, y - 5, ancho, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  for (const c of columnas) {
    const x = c.align === 'right' ? c.x : c.x;
    doc.text(c.label, x, y, { align: c.align || 'left' });
  }
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...AZUL);
  filas.forEach((fila, i) => {
    if (y > 272) {
      doc.addPage();
      y = 20;
    }
    if (i % 2 === 1) {
      doc.setFillColor(...CEBRA);
      doc.rect(M, y - 4.5, ancho, 7, 'F');
    }
    for (const c of columnas) {
      doc.text(String(fila[c.key] ?? ''), c.x, y, { align: c.align || 'left' });
    }
    y += 7;
  });
  return y;
}

export function generatePresupuestoPDF(presupuesto, negocio = {}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const { W, M, y: y0 } = encabezado(
    doc,
    negocio,
    `PRESUPUESTO Nº ${presupuesto.numero}`,
    `Fecha: ${fecha(presupuesto.creadoEn)}`
  );
  let y = y0;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...AZUL);
  doc.text('Cliente:', M, y);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...GRIS);
  doc.text(presupuesto.cliente?.nombre || 'Sin cliente', M + 18, y);
  if (presupuesto.cliente?.telefono) doc.text(presupuesto.cliente.telefono, M + 18, y + 5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...ACENTO);
  doc.text(String(presupuesto.estado || 'NUEVO'), W - M, y, { align: 'right' });

  y += 12;

  const items = presupuesto.items || [];
  const filas = items.map((it, i) => {
    const cant = Number(it.cantidad) || 0;
    const pu = Number(it.precioUnitario) || 0;
    return {
      n: String(i + 1),
      desc: it.descripcion || '',
      cant: String(cant),
      unit: plata(pu),
      total: plata(cant * pu),
    };
  });

  y = tabla(
    doc,
    W,
    M,
    y,
    [
      { key: 'n', label: '#', x: M + 2 },
      { key: 'desc', label: 'Descripción', x: M + 10 },
      { key: 'cant', label: 'Cant', x: W - M - 45, align: 'right' },
      { key: 'unit', label: 'P. Unit', x: W - M - 28, align: 'right' },
      { key: 'total', label: 'Total', x: W - M - 2, align: 'right' },
    ],
    filas
  );

  y += 3;
  doc.setDrawColor(...BORDE);
  doc.line(W - M - 72, y, W - M, y);
  y += 7;

  const subtotal = items.reduce((a, it) => a + (Number(it.cantidad) || 0) * (Number(it.precioUnitario) || 0), 0);
  const total = presupuesto.total != null ? Number(presupuesto.total) : subtotal;
  const descuento = subtotal - total;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...GRIS);
  doc.text('SUBTOTAL', W - M - 74, y);
  doc.setTextColor(...AZUL);
  doc.text(plata(subtotal), W - M, y, { align: 'right' });
  y += 6;
  if (descuento > 0.001) {
    doc.setTextColor(...GRIS);
    doc.text('DESCUENTO', W - M - 74, y);
    doc.text('-' + plata(descuento), W - M, y, { align: 'right' });
    y += 6;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...AZUL);
  doc.text('TOTAL', W - M - 74, y);
  doc.text(plata(total), W - M, y, { align: 'right' });

  y += 12;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...GRIS);
  if (presupuesto.notas) {
    doc.text('Notas: ' + presupuesto.notas, M, y, { maxWidth: W - 2 * M });
    y += 10;
  }
  if (presupuesto.vigenciaDias) {
    doc.setFontSize(8.5);
    doc.text(`Válido por ${presupuesto.vigenciaDias} días desde la fecha de emisión.`, M, y);
  }

  const nombre = (presupuesto.cliente?.nombre || 'sin-cliente').replace(/\s+/g, '-').toLowerCase();
  doc.save(`presupuesto-${presupuesto.numero}-${nombre}.pdf`);
}

function kpis(doc, W, M, y, datos) {
  const ancho = (W - M * 2 - 9) / 4;
  const alto = 20;
  datos.forEach((d, i) => {
    const x = M + i * (ancho + 3);
    doc.setFillColor(...CEBRA);
    doc.roundedRect(x, y, ancho, alto, 2, 2, 'F');
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRIS);
    doc.text(d.label, x + 3, y + 6.5);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...AZUL);
    doc.text(String(d.valor), x + 3, y + 14.5);
  });
  return y + alto + 8;
}

export function generateReportePDF(datos = {}, rango = {}, negocio = {}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const { W, M, y: y0 } = encabezado(doc, negocio, 'REPORTE', rango.etiqueta || '');
  let y = y0;

  const stats = datos.stats || { total: 0, promedio: 0, conVentas: 0, mejor: 0 };
  y = kpis(doc, W, M, y, [
    { label: 'Ingresos', valor: plata(stats.total) },
    { label: 'Promedio diario', valor: plata(Math.round(stats.promedio || 0)) },
    { label: 'Días con ventas', valor: `${stats.conVentas || 0}` },
    { label: 'Mejor día', valor: plata(stats.mejor || 0) },
  ]);

  const seccion = (titulo) => {
    if (y > 250) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...AZUL);
    doc.text(titulo, M, y);
    y += 7;
  };

  if ((datos.metodos || []).length) {
    seccion('Ingresos por método de pago');
    y = tabla(
      doc, W, M, y,
      [
        { key: 'metodo', label: 'Método', x: M + 2 },
        { key: 'total', label: 'Total', x: W - M - 2, align: 'right' },
      ],
      datos.metodos.map((m) => ({ metodo: m.label, total: plata(m.value) }))
    );
    y += 8;
  }

  if ((datos.topServicios || []).length) {
    seccion('Servicios más cobrados');
    y = tabla(
      doc, W, M, y,
      [
        { key: 'nombre', label: 'Servicio', x: M + 2 },
        { key: 'cantidad', label: 'Cobros', x: W - M - 40, align: 'right' },
        { key: 'total', label: 'Total', x: W - M - 2, align: 'right' },
      ],
      datos.topServicios.slice(0, 12).map((s) => ({
        nombre: s.nombre,
        cantidad: String(s.cantidad),
        total: plata(s.total),
      }))
    );
    y += 8;
  }

  if ((datos.topProductos || []).length) {
    seccion('Productos más vendidos');
    y = tabla(
      doc, W, M, y,
      [
        { key: 'nombre', label: 'Producto', x: M + 2 },
        { key: 'cantidad', label: 'Unidades', x: W - M - 40, align: 'right' },
        { key: 'total', label: 'Total', x: W - M - 2, align: 'right' },
      ],
      datos.topProductos.slice(0, 12).map((p) => ({
        nombre: p.nombre,
        cantidad: String(p.cantidad),
        total: plata(p.total),
      }))
    );
    y += 8;
  }

  if ((datos.comisiones || []).length) {
    seccion('Comisiones por profesional');
    y = tabla(
      doc, W, M, y,
      [
        { key: 'nombre', label: 'Profesional', x: M + 2 },
        { key: 'cantidad', label: 'Cobros', x: W - M - 40, align: 'right' },
        { key: 'comision', label: 'Comisión', x: W - M - 2, align: 'right' },
      ],
      datos.comisiones.map((c) => ({
        nombre: c.nombre,
        cantidad: String(c.cantidad),
        comision: plata(c.comision),
      }))
    );
    y += 8;
  }

  const agenda = datos.agenda;
  if (agenda) {
    seccion('Agenda');
    const ocupaciones = (agenda.ocupacion || []).filter((d) => d.slots > 0);
    const ocupProm = ocupaciones.length
      ? Math.round(ocupaciones.reduce((a, d) => a + d.value, 0) / ocupaciones.length)
      : 0;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...AZUL);
    doc.text(`Ocupación promedio: ${ocupProm}%`, M, y);
    y += 5.5;
    doc.text(`Tasa de no-show: ${agenda.noShow?.global ?? 0}%`, M, y);
    y += 8;

    if ((agenda.clv || []).length) {
      y = tabla(
        doc, W, M, y,
        [
          { key: 'nombre', label: 'Cliente', x: M + 2 },
          { key: 'visitas', label: 'Visitas', x: W - M - 40, align: 'right' },
          { key: 'gasto', label: 'Gasto', x: W - M - 2, align: 'right' },
        ],
        agenda.clv.map((c) => ({
          nombre: c.nombre,
          visitas: String(c.visitas),
          gasto: plata(c.gasto),
        }))
      );
    }
  }

  doc.save(`reporte-${rango.archivo || 'periodo'}.pdf`);
}

export function generateReciboAbonoPDF(deuda, abono, negocio = {}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const abonado = Number(abono?.monto) || 0;
  const saldoAnterior = (Number(deuda.saldo) || 0) + abonado;
  const { W, M, y: y0 } = encabezado(
    doc,
    negocio,
    'RECIBO DE ABONO',
    `Nº ${abono?.id || '-'} · ${fecha(abono?.fecha)}`
  );
  let y = y0;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...AZUL);
  doc.text('Cliente:', M, y);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...GRIS);
  doc.text(deuda.cliente?.nombre || 'Sin cliente', M + 18, y);
  if (deuda.cliente?.telefono) doc.text(deuda.cliente.telefono, M + 18, y + 5);
  y += 12;

  y = tabla(
    doc,
    W,
    M,
    y,
    [
      { key: 'concepto', label: 'Concepto', x: M + 2 },
      { key: 'anterior', label: 'Saldo anterior', x: W - M - 62, align: 'right' },
      { key: 'abono', label: 'Abono', x: W - M - 34, align: 'right' },
      { key: 'saldo', label: 'Saldo actual', x: W - M - 2, align: 'right' },
    ],
    [
      {
        concepto: deuda.concepto || 'Deuda',
        anterior: plata(saldoAnterior),
        abono: plata(abonado),
        saldo: plata(deuda.saldo),
      },
    ]
  );

  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...GRIS);
  doc.text(`Método de pago: ${abono?.metodo || 'EFECTIVO'}`, M, y);

  const nombre = (deuda.cliente?.nombre || 'cliente').replace(/\s+/g, '-').toLowerCase();
  doc.save(`abono-${abono?.id || 0}-${nombre}.pdf`);
}
