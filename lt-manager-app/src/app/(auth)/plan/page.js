import { redirect } from 'next/navigation';
import { getUsuario } from '@/lib/auth';
import { TIPOS } from '@/lib/permisos';
import PlanForm from './PlanForm';
import styles from './plan.module.css';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Elegí tu plan | L&T Agendas',
  description: 'Elegí el plan de L&T Manager para empezar a gestionar tu negocio.',
};

const PLANES = [
  {
    key: 'STARTER',
    nombre: 'Starter',
    precio: 'Gratis',
    periodo: 'para siempre',
    tagline: 'Para arrancar a ordenar tu negocio',
    features: [
      '1 negocio',
      'Clientes y agenda de turnos',
      'Cobros y estado de cuenta',
      'Panel con métricas',
    ],
    destacado: false,
  },
  {
    key: 'PYME',
    nombre: 'PYME',
    precio: '$9.990',
    periodo: '/mes',
    tagline: 'Para negocios que ya venden todos los días',
    features: [
      'Hasta 3 negocios',
      'Todo lo del plan Starter',
      'Productos, stock y ventas',
      'Gastos, caja y reportes',
      'Equipo hasta 5 personas',
      'Difusión por WhatsApp',
    ],
    destacado: true,
  },
  {
    key: 'EMPRESA',
    nombre: 'Empresa',
    precio: '$19.990',
    periodo: '/mes',
    tagline: 'Para equipos que manejan mucho volumen',
    features: [
      'Negocios ilimitados',
      'Todo lo del plan PYME',
      'Comisiones por empleado',
      'Deudas y cuenta corriente',
      'Promos y gift cards',
      'Asistente IA incluido',
    ],
    destacado: false,
  },
];

export default async function PlanPage() {
  const usuario = await getUsuario();
  if (!usuario) redirect('/login');
  if (usuario.tipo !== TIPOS.NEGOCIO) {
    redirect(usuario.tipo === TIPOS.CLIENTE ? '/cuenta' : '/home');
  }
  if (usuario.planConfirmado) redirect('/dashboard');

  return (
    <div className={styles.page}>
      <div className={styles.logo}>
        <div className={styles.logoMark}>L</div>
        <h1 className={styles.title}>Elegí tu plan</h1>
        <p className={styles.subtitle}>
          Último paso para entrar a <strong>L&T Manager</strong>. Empezá gratis y cambiá de plan
          cuando quieras.
        </p>
      </div>

      <PlanForm planes={PLANES} />
    </div>
  );
}