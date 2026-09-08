import React from 'react';
import styles from './TotalBar.module.css';

export default function TotalBar({ children, valor, tone = 'accent', className = '' }) {
  return (
    <div className={`${styles.bar} ${className}`}>
      <span className={styles.label}>{children}</span>
      <span className={`${styles.valor} ${styles[tone]}`}>{valor}</span>
    </div>
  );
}