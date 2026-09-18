'use client';

import { useState } from 'react';
import Icono from '@/components/ui/Icono';
import styles from './AvisoIA.module.css';
import { TEXTO_IA_CORTO } from '@/lib/iaTransparencia';

// Banner persistente de disclosure de IA. Se muestra durante toda la sesión
// del chat y puede cerrarse; vuelve a aparecer en cada sesión nueva.
export default function AvisoIA({ texto = TEXTO_IA_CORTO }) {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;

  return (
    <div className={styles.aviso} role="status" aria-live="polite">
      <span className={styles.icono}>
        <Icono nombre="sparkles" size={15} />
      </span>
      <p className={styles.texto}>{texto}</p>
      <button
        type="button"
        className={styles.cerrar}
        onClick={() => setVisible(false)}
        aria-label="Cerrar aviso de IA"
      >
        <Icono nombre="x" size={13} />
      </button>
    </div>
  );
}
