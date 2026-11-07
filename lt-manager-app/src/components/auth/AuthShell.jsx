import Link from 'next/link';
import Icono from '@/components/ui/Icono';
import ToggleTema from '@/components/landing/ToggleTema';
import styles from './AuthShell.module.css';

const PUNTOS = ['11 rubros listos para usar', 'Reservas online desde el link', 'Cambiás de plan cuando quieras'];

// Marco de las pantallas de cuenta. Desktop: marca a la izquierda, formulario a
// la derecha. Mobile: marca fina arriba y el formulario ocupando la pantalla.
export default function AuthShell({ kicker, titulo, texto, children }) {
  return (
    <div className={styles.split}>
      <aside className={styles.marca}>
        <Link href="/" className={styles.marcaTop}>
          B&amp;T Manager
        </Link>

        <div className={styles.marcaCuerpo}>
          <p className={styles.kicker}>{kicker}</p>
          <p className={styles.marcaTitulo}>{titulo}</p>
          <p className={styles.marcaTexto}>{texto}</p>
          <ul className={styles.marcaLista}>
            {PUNTOS.map((p) => (
              <li key={p}>
                <Icono nombre="check" size={16} />
                {p}
              </li>
            ))}
          </ul>
        </div>

        <p className={styles.marcaPie}>Hecho para negocios chicos de Argentina.</p>
      </aside>

      <div className={styles.panel}>
        <header className={styles.barra}>
          <Link href="/" className={styles.marcaMobile}>
            B&amp;T Manager
          </Link>
          <ToggleTema />
        </header>

        <div className={styles.panelInner}>{children}</div>

        <p className={styles.volver}>
          <Link href="/">Volver al inicio</Link>
        </p>
      </div>
    </div>
  );
}
