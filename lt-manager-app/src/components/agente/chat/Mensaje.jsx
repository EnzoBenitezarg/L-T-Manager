'use client';

import Markdown from '@/components/ui/Markdown';
import Icono from '@/components/ui/Icono';
import styles from './chat.module.css';

export function Mensaje({ mio = false, texto, error = false, onReintentar, children }) {
  return (
    <div className={`${styles.mensaje} ${mio ? styles.mio : styles.suyo}`}>
      {texto && (
        <div className={`${styles.globo} ${error ? styles.conError : ''}`}>
          {mio ? texto : <Markdown content={texto} />}
        </div>
      )}
      {children}
      {error && onReintentar && (
        <button type="button" className={styles.chico} onClick={onReintentar}>
          <Icono nombre="refresh" size={16} /> Probar de nuevo
        </button>
      )}
    </div>
  );
}

export function Pensando() {
  return (
    <div className={`${styles.mensaje} ${styles.suyo}`} role="status">
      <div className={`${styles.globo} ${styles.pensando}`}>
        <span /><span /><span />
        <em>Pensando</em>
      </div>
    </div>
  );
}

// Frases para arrancar: unas se completan, otras se mandan solas.
export function Arranques({ arranques, onCompletar, onEnviar }) {
  return (
    <div className={styles.arranques}>
      <div className={styles.empieza}>
        {arranques.empieza.map((a) => (
          <button key={a.label} type="button" onClick={() => onCompletar(a.texto)}>
            <Icono nombre={a.icono} size={20} />
            {a.label}
          </button>
        ))}
      </div>
      <div className={styles.preguntas}>
        {arranques.pregunta.map((p) => (
          <button key={p} type="button" onClick={() => onEnviar(p)}>{p}</button>
        ))}
      </div>
    </div>
  );
}
