'use client';

import Button from '@/components/ui/Button';
import styles from './TarjetaSelloCard.module.css';

export default function TarjetaSelloCard({ progreso, onAccion, loading }) {
  const tarjeta = progreso?.tarjeta;
  if (!tarjeta) return null;

  const total = tarjeta.cantidadSellos;
  const actuales = Math.min(progreso.sellosActuales || 0, total);
  const completada = actuales >= total;

  return (
    <div className={`${styles.card} ${completada ? styles.cardDone : ''}`}>
      <div className={styles.head}>
        <div className={styles.titulo}>
          <span className={styles.nombre}>{tarjeta.nombre}</span>
          <span className={styles.meta}>
            {tarjeta.servicio ? `Solo ${tarjeta.servicio.nombre}` : 'Todos los servicios'} · {tarjeta.recompensa}
          </span>
        </div>
        {progreso.completadas > 0 && (
          <span className={styles.completadas}>
            {progreso.completadas} completada{progreso.completadas !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      <div className={styles.sellos} role="img" aria-label={`${actuales} de ${total} sellos`}>
        {Array.from({ length: total }).map((_, i) => (
          <span key={i} className={`${styles.sello} ${i < actuales ? styles.selloOn : ''}`} aria-hidden="true" />
        ))}
      </div>

      <div className={styles.foot}>
        <span className={styles.contador}>{actuales} / {total} sellos</span>
        {completada ? (
          <span className={styles.aviso}>¡Tarjeta completa! Puede canjear: {tarjeta.recompensa}</span>
        ) : (
          <span className={styles.falta}>Faltan {total - actuales}</span>
        )}
        {onAccion && (
          completada ? (
            <Button size="sm" onClick={() => onAccion('CANJEAR')} disabled={loading}>
              Canjear recompensa
            </Button>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => onAccion('SELLO')} disabled={loading}>
              Sumar sello
            </Button>
          )
        )}
      </div>
    </div>
  );
}
