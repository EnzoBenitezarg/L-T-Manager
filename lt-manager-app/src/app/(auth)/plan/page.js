import Marca from '@/components/ui/Marca';
import { redirect } from 'next/navigation';
import { getUsuario } from '@/lib/auth';
import { PLANES, puedeEntrarAlPanel } from '@/lib/planes';
import { TIPOS } from '@/lib/permisos';
import PlanForm from './PlanForm';
import styles from './plan.module.css';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Elegí tu plan | B&T Manager',
  description: 'Elegí el plan de B&T Manager para empezar a gestionar tu negocio.',
};

export default async function PlanPage({ searchParams }) {
  const usuario = await getUsuario();
  if (!usuario) redirect('/login');
  if (usuario.tipo !== TIPOS.NEGOCIO) {
    redirect(usuario.tipo === TIPOS.CLIENTE ? '/cuenta' : '/home');
  }
  // Primer ingreso o cambio de plan desde configuración (?cambiar=1)
  const sp = searchParams ? await searchParams : {};
  if (puedeEntrarAlPanel(usuario) && sp.cambiar !== '1') redirect('/dashboard');

  return (
    <div className={styles.page}>
      <div className={styles.logo}>
        <div className={styles.logoMark}><Marca /></div>
        <h1 className={styles.title}>Elegí tu plan</h1>
        <p className={styles.subtitle}>
          Último paso para entrar a <strong>B&T Manager</strong>. Elegís un plan, lo pagás y el
          panel se habilita. Podés cambiarlo o darlo de baja cuando quieras.
        </p>
      </div>

      <PlanForm planes={PLANES} />
    </div>
  );
}