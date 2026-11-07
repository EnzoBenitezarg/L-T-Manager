import Link from 'next/link';
import styles from './estado.module.css';

export default function NotFound() {
  return (
    <main className={styles.contenedor}>
      <span className={styles.codigo}>404</span>
      <h1 className={styles.titulo}>Esta página no existe</h1>
      <p className={styles.texto}>
        Puede que el link esté viejo o que la dirección tenga un error. Volvé al inicio y seguí desde ahí.
      </p>
      <div className={styles.acciones}>
        <Link href="/" className={styles.primario}>
          Ir al inicio
        </Link>
        <Link href="/dashboard" className={styles.secundario}>
          Ir al panel
        </Link>
      </div>
    </main>
  );
}
