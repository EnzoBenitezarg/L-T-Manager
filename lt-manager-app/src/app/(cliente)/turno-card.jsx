import { RUBROS, rubroIcono } from '@/lib/navegacion';
import Icono from '@/components/ui/Icono';
import { etiquetaEstado, formatoFecha, formatearPrecio, puedeCancelar } from './helpers';
import CancelarReserva from './cancelar-reserva';
import styles from './cuenta/cuenta.module.css';

function rubroEtiqueta(rubro) {
  return RUBROS.find((r) => r.key === rubro)?.label || rubro;
}

// Server-safe card: el botón de cancelar es un componente cliente aislado.
export default function TurnoCard({ turno }) {
  const est = etiquetaEstado(turno.estado);
  const f = formatoFecha(turno.fecha);
  const cancelable = puedeCancelar(turno);

  return (
    <article className={styles.card}>
      <div className={styles.cardMain}>
        <div className={styles.cardFecha}>
          <span className={styles.cardDia}>{f.fechaLarga}</span>
          <span className={styles.cardHora}>{f.hora}</span>
        </div>
        <div className={styles.cardInfo}>
          <h3 className={styles.cardTitulo}>{turno.servicio?.nombre || 'Servicio'}</h3>
          <p className={styles.cardNegocio}>
            <Icono nombre={rubroIcono(turno.negocio?.rubro)} size={13} />{' '}
            {turno.negocio?.nombre} · {rubroEtiqueta(turno.negocio?.rubro)}
          </p>
        </div>
      </div>
      <div className={styles.cardSide}>
        <span className={styles.cardPrecio}>{formatearPrecio(turno.servicio?.precio)}</span>
        <span className={styles.estadoBadge} style={{ color: est.color, background: est.bg }}>
          {est.label}
        </span>
        {cancelable && <CancelarReserva turnoId={turno.id} />}
      </div>
    </article>
  );
}