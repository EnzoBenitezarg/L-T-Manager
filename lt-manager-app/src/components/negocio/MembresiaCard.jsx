'use client';

import Button from '@/components/ui/Button';
import styles from './MembresiaCard.module.css';

const ESTADOS = {
  AL_DIA: { label: 'Activa', cls: 'alDia' },
  POR_VENCER: { label: 'Por vencer', cls: 'porVencer' },
  VENCIDO: { label: 'Vencida', cls: 'vencido' },
};

const fmtFecha = (d) => new Date(d).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });

export default function MembresiaCard({ cliente, membresia, ultimoCheckIn, onCheckIn, cargando }) {
  const meta = ESTADOS[membresia?.estado] || { label: 'Sin plan', cls: 'sinPlan' };
  const vencida = membresia?.estado === 'VENCIDO';

  return (
    <div className={styles.card}>
      <div className={styles.head}>
        <span className={styles.nombre}>{cliente.nombre}</span>
        <span className={`${styles.badge} ${styles[meta.cls]}`}>{meta.label}</span>
      </div>

      <div className={styles.detalle}>
        {membresia ? (
          <>
            <span className={styles.plan}>{membresia.servicio}</span>
            <span className={styles.vence}>
              {vencida
                ? `Venció el ${fmtFecha(membresia.vence)}`
                : `Vence el ${fmtFecha(membresia.vence)} · ${membresia.diasParaVencer} día${membresia.diasParaVencer !== 1 ? 's' : ''}`}
            </span>
          </>
        ) : (
          <span className={styles.vence}>Sin cuota registrada</span>
        )}
        {ultimoCheckIn && (
          <span className={styles.checkIn}>Último ingreso: {fmtFecha(ultimoCheckIn.fecha)}</span>
        )}
      </div>

      <div className={styles.acciones}>
        <Button type="button" size="sm" variant="secondary" disabled={cargando} onClick={() => onCheckIn(cliente)}>
          {cargando ? 'Registrando...' : 'Registrar ingreso'}
        </Button>
      </div>
    </div>
  );
}
