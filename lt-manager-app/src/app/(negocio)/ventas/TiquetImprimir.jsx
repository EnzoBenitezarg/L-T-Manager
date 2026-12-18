'use client';

import Button from '@/components/ui/Button';
import Icono from '@/components/ui/Icono';
import { formatearMonto, METODO_NOMBRE } from '@/lib/formato';
import styles from './TiquetImprimir.module.css';

function redondear(n) {
  return Math.round(n * 100) / 100;
}

export default function TiquetImprimir({
  negocioNombre,
  numero,
  fecha,
  cliente,
  vendedor,
  metodo,
  items = [],
  onClose,
}) {
  const horaLegible = fecha
    ? new Date(fecha).toLocaleString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit', hour12: false,
      })
    : '';

  const lineas = items.map((i) => {
    const cantidad = Number(i.cantidad) || 1;
    const precio = Number(i.precio) || 0;
    const desc = Math.min(100, Math.max(0, Number(i.descuento) || 0));
    const subtotal = redondear(cantidad * precio * (1 - desc / 100));
    const bruto = redondear(cantidad * precio);
    return { ...i, cantidad, precio, desc, subtotal, bruto };
  });
  const total = redondear(lineas.reduce((acc, l) => acc + l.subtotal, 0));
  const ahorro = redondear(lineas.reduce((acc, l) => acc + l.bruto - l.subtotal, 0));

  const mascara = METODO_NOMBRE[metodo] || metodo || '';

  return (
    <div className={styles.overlay} onClick={onClose} role="dialog" aria-modal="true" aria-label="Tique 80mm">
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={`${styles.barra} noPrint`}>
          <h3 className={styles.barraTitulo}>Tique 80mm</h3>
          <button type="button" className={styles.cerrar} onClick={onClose} aria-label="Cerrar">
            <Icono nombre="x" size={16} />
          </button>
        </div>

        <div className={styles.tiquet}>
          <div className={styles.tiquetCabecera}>
            <div className={styles.tiquetNegocio}>{negocioNombre}</div>
            {numero && <div className={styles.tiquetNumero}>Nº {numero}</div>}
            {horaLegible && <div className={styles.tiquetFecha}>{horaLegible}</div>}
          </div>

          {cliente && (
            <div className={styles.tiquetFilaMeta}>
              <span>{cliente.nombre}</span>
              {cliente.telefono && <span>{cliente.telefono}</span>}
              {cliente.esMayorista && <span className={styles.tiquetMayorista}>MAYORISTA</span>}
            </div>
          )}

          <div className={styles.tiquetSeparador}>--------------------------------</div>

          <div className={styles.tiquetItems}>
            {lineas.map((i, idx) => (
              <div key={`${i.nombre}-${idx}`} className={styles.tiquetItem}>
                <div className={styles.tiquetItemPrincipal}>
                  <span className={styles.tiquetItemNombre}>
                    {i.cantidad} x {i.nombre}
                  </span>
                  <span className={styles.tiquetItemMonto}>{formatearMonto(i.subtotal)}</span>
                </div>
                <div className={styles.tiquetItemDetalle}>
                  <span>
                    {formatearMonto(i.precio)} c/u
                    {i.unidad && i.unidad !== 'unidad' ? ` por ${i.unidad}` : ''}
                  </span>
                  {i.desc > 0 && <span>desc {i.desc}% ({formatearMonto(i.bruto - i.subtotal)})</span>}
                </div>
              </div>
            ))}
          </div>

          <div className={styles.tiquetSeparador}>--------------------------------</div>

          {ahorro > 0 && (
            <div className={styles.tiquetTotalFila}>
              <span>Descuentos</span>
              <span>-{formatearMonto(ahorro)}</span>
            </div>
          )}
          <div className={`${styles.tiquetTotalFila} ${styles.tiquetTotal}`}>
            <span>TOTAL</span>
            <span>{formatearMonto(total)}</span>
          </div>

          <div className={styles.tiquetPie}>
            {mascara && <div>Pagado: {mascara}</div>}
            {vendedor && <div>Atendió: {vendedor}</div>}
          </div>

          <div className={styles.tiquetGracias}>¡Gracias por tu compra!</div>
        </div>

        <div className={`${styles.pie} noPrint`}>
          <Button variant="secondary" onClick={onClose} type="button">
            Cerrar
          </Button>
          <Button onClick={() => window.print()} type="button">
            <Icono nombre="print" size={15} />
            Imprimir tique
          </Button>
        </div>
      </div>
    </div>
  );
}