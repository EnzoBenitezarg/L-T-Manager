import React from 'react';
import Icono from './Icono';
import styles from './EmptyState.module.css';

export default function EmptyState({ icono = 'info', titulo, detalle, children, className = '' }) {
  return (
    <div className={`${styles.empty} ${className}`}>
      {icono && (
        <span className={styles.icono}>
          <Icono nombre={icono} size={28} />
        </span>
      )}
      {titulo && <div className={styles.titulo}>{titulo}</div>}
      {detalle && <div className={styles.detalle}>{detalle}</div>}
      {children && <div className={styles.acciones}>{children}</div>}
    </div>
  );
}