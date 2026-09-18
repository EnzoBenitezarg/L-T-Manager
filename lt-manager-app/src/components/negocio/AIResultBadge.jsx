'use client';

import Icono from '@/components/ui/Icono';
import styles from './AIResultBadge.module.css';
import { ETIQUETA_IA } from '@/lib/iaTransparencia';

// Sello de contenido generado por IA (EU AI Act Art. 50(2)).
export default function AIResultBadge({ texto = ETIQUETA_IA, detalle }) {
  return (
    <span
      className={styles.badge}
      title={detalle || 'Contenido generado con inteligencia artificial'}
    >
      <Icono nombre="sparkles" size={12} />
      {texto}
    </span>
  );
}
