import Link from 'next/link';
import Marca from '@/components/ui/Marca';
import ToggleTema from '@/components/landing/ToggleTema';
import { MAIL_SOPORTE } from '@/lib/contacto';
import styles from './AuthShell.module.css';

// Marco de las pantallas de cuenta: una sola columna centrada, sin publicidad.
// La persona vino a hacer una cosa (entrar o crear la cuenta) y nada la distrae.
export default function AuthShell({ children, ancho = 'normal' }) {
  return (
    <div className={styles.marco}>
      <header className={styles.barra}>
        <Link href="/" className={styles.marca} aria-label="B&T Manager, volver al inicio">
          <Marca size={32} className={styles.cara} />
          B&amp;T Manager
        </Link>
        <ToggleTema />
      </header>

      <main className={`${styles.columna} ${ancho === 'ancho' ? styles.columnaAncha : ''}`}>{children}</main>

      <footer className={styles.pie}>
        <Link href="/">Volver al inicio</Link>
        <a href={`mailto:${MAIL_SOPORTE}`}>Ayuda</a>
        <Link href="/legal/terminos">Términos</Link>
        <Link href="/legal/privacidad">Privacidad</Link>
      </footer>
    </div>
  );
}
