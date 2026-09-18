import Link from 'next/link';
import Icono from '@/components/ui/Icono';
import styles from './AuthShell.module.css';

const PUNTOS = ['Todas las funciones en los 3 planes', '11 rubros listos para usar', 'Cambiás de plan cuando quieras'];

// Shell de las pantallas de cuenta: en desktop parte la pantalla en dos
// columnas (marca a la izquierda, formulario a la derecha); en mobile la
// marca se comprime a un header fino y manda el formulario.
export default function AuthShell({ kicker, titulo, texto, children }) {
  return (
    <div className={styles.split}>
      <aside className={styles.marca}>
        <Link href="/" className={styles.marcaTop}>
          <span className={styles.mark}>L</span>
          <span className={styles.marcaNombre}>L&T Agendas</span>
        </Link>

        <div className={styles.marcaCuerpo}>
          <p className={styles.kicker}>{kicker}</p>
          <p className={styles.marcaTitulo}>{titulo}</p>
          <p className={styles.marcaTexto}>{texto}</p>
          <ul className={styles.marcaLista}>
            {PUNTOS.map((p) => (
              <li key={p}>
                <Icono nombre="check" size={15} />
                {p}
              </li>
            ))}
          </ul>
        </div>

        <p className={styles.marcaPie}>Hecho para negocios chicos de Argentina.</p>
      </aside>

      <div className={styles.panel}>
        <div className={styles.panelInner}>
          <header className={styles.mobileHead}>
            <Link href="/" className={styles.mobileBrand}>
              <span className={styles.mark}>L</span>
              <span className={styles.marcaNombre}>L&T Agendas</span>
            </Link>
            <Link href="/" className={styles.mobileBack}>
              Volver al inicio
            </Link>
          </header>
          {children}
        </div>
      </div>
    </div>
  );
}
