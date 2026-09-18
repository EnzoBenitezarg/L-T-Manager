import React from 'react';
import Icono from './Icono';
import styles from './StatCard.module.css';

export default function StatCard({ icono, label, valor, tendencia, className = '', ...props }) {
  return (
    <div className={`${styles.card} ${className}`} {...props}>
      {icono && (
        <span className={styles.icono}>
          <Icono nombre={icono} size={18} />
        </span>
      )}
      <div className={styles.info}>
        <span className={styles.label}>{label}</span>
        <span className={styles.valor} title={String(valor ?? '')}>{valor}</span>
      </div>
      {tendencia && (
        <span className={`${styles.tendencia} ${styles[tendencia.dir]}`}>
          <Icono nombre={tendencia.dir === 'up' ? 'trendingUp' : tendencia.dir === 'down' ? 'trendingDown' : 'minus'} size={13} />
          {tendencia.texto}
        </span>
      )}
    </div>
  );
}