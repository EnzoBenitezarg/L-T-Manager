import Marca from '@/components/ui/Marca';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getUsuario } from '@/lib/auth';
import LogoutButton from './logout-button';
import AvisoEmail from '@/components/ui/AvisoEmail';
import { emailVerificado } from '@/lib/identidad';
import styles from './layout.module.css';

export const dynamic = 'force-dynamic';

export default async function ClienteLayout({ children }) {
  const usuario = await getUsuario();
  if (!usuario) redirect('/login');

  if (usuario.tipo !== 'CLIENTE') {
    // Cuentas de negocio/empleado usan su propio panel
    redirect('/dashboard');
  }

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link href="/cuenta" className={styles.brand}>
          <span className={styles.logoMark}><Marca /></span>
          <span className={styles.brandName}>Mis reservas</span>
        </Link>

        <nav className={styles.nav} aria-label="Portal de cliente">
          <Link href="/cuenta" className={styles.navLink}>
            Mis citas
          </Link>
          <Link href="/reservar" className={styles.primaryLink}>
            Reservar turno
          </Link>
          <LogoutButton />
        </nav>
      </header>
      <main className={styles.main}>
        {!emailVerificado(usuario) && <AvisoEmail email={usuario.email} />}
        {children}
      </main>
    </div>
  );
}