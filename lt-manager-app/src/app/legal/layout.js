import Marca from '@/components/ui/Marca';
import Link from 'next/link';
import styles from './layout.module.css';

export const metadata = {
  title: 'Legal · B&T Manager',
  description: 'Políticas legales de B&T Manager: privacidad, términos, cookies y seguridad.',
};

export default function LegalLayout({ children }) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand}>
          <span className={styles.brandMark}><Marca /></span> B&T Manager
        </Link>
        <Link href="/" className={styles.volver}>Volver al inicio</Link>
      </header>
      <main className={styles.main}>{children}</main>
      <footer className={styles.footer}>
        <nav className={styles.nav} aria-label="Documentos legales">
          <Link href="/legal/privacidad">Privacidad</Link>
          <Link href="/legal/terminos">Términos</Link>
          <Link href="/legal/cookies">Cookies</Link>
          <Link href="/legal/seguridad">Seguridad</Link>
        </nav>
      </footer>
    </div>
  );
}
