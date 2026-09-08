import React from 'react';
import styles from './Pill.module.css';

const TONES = {
  neutral: '',
  accent: 'accent',
  green: 'green',
  red: 'red',
  yellow: 'yellow',
  navy: 'navy',
};

export default function Pill({ children, tone = 'neutral', solido = false, className = '' }) {
  return (
    <span className={`${styles.pill} ${solido ? styles.solido : styles[TONES[tone]]} ${className}`}>
      {children}
    </span>
  );
}