'use client';

import Link from 'next/link';
import styles from './estado.module.css';

export default function Error({ error, reset }) {
  return (
    <main className={styles.contenedor}>
      <span className={styles.codigo}>Error</span>
      <h1 className={styles.titulo}>Algo se rompió de este lado</h1>
      <p className={styles.texto}>
        No perdimos tus datos. Probá de nuevo; si sigue pasando, escribinos y lo miramos.
      </p>
      <div className={styles.acciones}>
        <button type="button" className={styles.primario} onClick={() => reset()}>
          Probar de nuevo
        </button>
        <Link href="/dashboard" className={styles.secundario}>
          Ir al panel
        </Link>
      </div>
      {error?.digest && (
        <p className={styles.texto} style={{ fontSize: '0.72rem', opacity: 0.6 }}>
          Código: {error.digest}
        </p>
      )}
    </main>
  );
}
