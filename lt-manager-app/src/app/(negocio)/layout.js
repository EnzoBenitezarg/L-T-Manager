import { redirect } from 'next/navigation';
import { getUsuario, getNegocioActivo, getMiembroActivo } from '@/lib/auth';
import { TIPOS } from '@/lib/permisos';
import { puedeEntrarAlPanel } from '@/lib/planes';
import Sidebar from '@/components/layout/Sidebar';
import CommandPalette from '@/components/ui/CommandPalette';
import AgenteProvider from '@/components/agente/AgenteProvider';
import styles from './layout.module.css';

export const dynamic = 'force-dynamic';

export default async function NegocioLayout({ children }) {
  const usuario = await getUsuario();
  if (!usuario) redirect('/login');
  // Las cuentas de cliente usan su propio portal, no el panel del negocio
  if (usuario.tipo === TIPOS.CLIENTE) redirect('/cuenta');
  // Sin plan pago vigente no se entra al panel: primero se elige el plan
  if (usuario.tipo === TIPOS.NEGOCIO && !puedeEntrarAlPanel(usuario)) redirect('/plan');

  const negocio = await getNegocioActivo();
  // Si no hay negocio (ni activo ni ninguno), ir al menú para elegir/crear
  if (!negocio) redirect('/home');

  const miembro = await getMiembroActivo(negocio.id);

  return (
    <>
      <div className={styles.body}>
        <Sidebar negocio={negocio} usuario={usuario} miembro={miembro} />
        <main className={styles.main}>{children}</main>
        <CommandPalette />
      </div>
      {/* Fuera del árbol del panel: sus cambios de estado no re-renderizan las pantallas. */}
      <AgenteProvider />
    </>
  );
}
