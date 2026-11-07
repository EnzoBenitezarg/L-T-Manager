'use client';

import styles from './estado.module.css';

// Reemplaza el documento entero cuando falla el layout raíz: no puede usar Link.
export default function GlobalError({ error, reset }) {
  return (
    <html lang="es">
      <body>
        <main className={styles.contenedor}>
          <span className={styles.codigo}>Error</span>
          <h1 className={styles.titulo}>La app no pudo cargar</h1>
          <p className={styles.texto}>
            Recargá la página. Si el problema sigue, escribinos a soporte y lo resolvemos.
          </p>
          <div className={styles.acciones}>
            <button type="button" className={styles.primario} onClick={() => reset()}>
              Recargar
            </button>
          </div>
          {error?.digest && <p className={styles.texto}>Código: {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}
