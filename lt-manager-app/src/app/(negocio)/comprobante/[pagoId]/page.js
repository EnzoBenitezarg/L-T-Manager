import { redirect, notFound } from 'next/navigation';
import { getNegocioActivo } from '@/lib/auth';
import prisma from '@/lib/prisma';
import BotonImprimir from '../boton-imprimir';
import styles from '../comprobante.module.css';

const METODO_LABEL = {
  EFECTIVO: 'Efectivo',
  TRANSFERENCIA: 'Transferencia',
  TARJETA: 'Tarjeta',
  MERCADO_PAGO: 'Mercado Pago',
};

export default async function ComprobantePage({ params }) {
  const { pagoId } = await params;
  const negocio = await getNegocioActivo();
  if (!negocio) redirect('/login');

  const pago = await prisma.pago.findFirst({
    where: { id: Number(pagoId), negocioId: negocio.id },
    include: { turno: { include: { cliente: true, servicio: true } } },
  });
  if (!pago) notFound();

  const monto = Number(pago.monto);
  const propina = Number(pago.propina || 0);
  const descuento = Number(pago.descuento || 0);
  const total = monto + propina;
  const fechaPago = new Date(pago.fecha).toLocaleString('es-AR');
  const fechaTurno = pago.turno?.fecha
    ? new Date(pago.turno.fecha).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })
    : null;
  const metodo = METODO_LABEL[pago.metodo] || pago.metodo;
  const inicial = (negocio.nombre || 'L').trim().charAt(0).toUpperCase();

  return (
    <div className={styles.page}>
      <div className={styles.acciones}>
        <BotonImprimir />
      </div>

      <div className={styles.comprobante}>
        <div className={styles.cabecera}>
          {negocio.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={negocio.logo} alt={negocio.nombre || 'Logo'} className={styles.logo} />
          ) : (
            <div className={styles.logoFallback}>{inicial}</div>
          )}
          <div>
            <div className={styles.negocioNombre}>{negocio.nombre}</div>
            <div className={styles.titulo}>Comprobante de pago</div>
          </div>
        </div>

        <div className={styles.encabezadoRow}>
          <div className={styles.encabezadoDato}>
            <span className={styles.encabezadoLabel}>Nº de pago</span>
            <span className={styles.encabezadoValor}>#{pago.id}</span>
          </div>
          <div className={styles.encabezadoDato}>
            <span className={styles.encabezadoLabel}>Fecha</span>
            <span className={styles.encabezadoValor}>{fechaPago}</span>
          </div>
          <span className={styles.estadoPill}>PAGADO</span>
        </div>

        <div className={styles.cuerpo}>
          <div className={styles.fila}>
            <label>Cliente</label>
            <strong>{pago.turno?.cliente?.nombre || '—'}</strong>
          </div>
          <div className={styles.fila}>
            <label>Servicio</label>
            <strong>
              {pago.turno?.servicio?.nombre || '—'}
              {fechaTurno && <span className={styles.servicioFecha}>{fechaTurno}</span>}
            </strong>
          </div>
          <div className={styles.fila}>
            <label>Método de pago</label>
            <strong>{metodo}</strong>
          </div>
          <div className={styles.fila}>
            <label>Monto</label>
            <strong>${monto.toLocaleString('es-AR')}</strong>
          </div>
          {propina > 0 && (
            <div className={styles.fila}>
              <label>Propina</label>
              <strong>${propina.toLocaleString('es-AR')}</strong>
            </div>
          )}
          {descuento > 0 && (
            <div className={styles.fila}>
              <label>Descuento</label>
              <strong>-${descuento.toLocaleString('es-AR')}</strong>
            </div>
          )}
          <div className={styles.total}>
            <label>Total</label>
            <span className={styles.totalMonto}>${total.toLocaleString('es-AR')}</span>
          </div>
        </div>

        <div className={styles.pie}>Muchas gracias por tu visita</div>
      </div>
    </div>
  );
}