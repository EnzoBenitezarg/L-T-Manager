import { redirect } from 'next/navigation';
import { getUsuario, getNegocioActivo, getMiembroActivo } from '@/lib/auth';
import { TIPOS } from '@/lib/permisos';
import { debeElegirPlan } from '@/lib/planes';
import Sidebar from '@/components/layout/Sidebar';
import Pestanias from '@/components/layout/Pestanias';
import CommandPalette from '@/components/ui/CommandPalette';
import CobroRapido from '@/components/negocio/cobro/CobroRapido';
import AgenteProvider from '@/components/agente/AgenteProvider';
import { ponerDemoAlDia } from '@/lib/demoViva';
import styles from './layout.module.css';

export const dynamic = 'force-dynamic';

export default async function NegocioLayout({ children }) {
  const usuario = await getUsuario();
  if (!usuario) redirect('/login');
  // Las cuentas de cliente usan su propio portal, no el panel del negocio
  if (usuario.tipo === TIPOS.CLIENTE) redirect('/cuenta');
  // Sin plan pago vigente no se entra al panel: primero se elige el plan
  if (debeElegirPlan(usuario)) redirect('/plan');
  // La cuenta demo corre sus fechas para terminar hoy (una vez por día).
  await ponerDemoAlDia(usuario);

  const negocio = await getNegocioActivo();
  // Si no hay negocio (ni activo ni ninguno), ir al menú para elegir/crear
  if (!negocio) redirect('/home');

  const miembro = await getMiembroActivo(negocio.id);

  // Solo lo que el menú muestra: estos datos viajan al navegador.
  const datosMenu = {
    negocio: { id: negocio.id, nombre: negocio.nombre, rubro: negocio.rubro, modulos: negocio.modulos },
    miembro: miembro && { rol: miembro.rol, modulosPermitidos: miembro.modulosPermitidos },
  };

  return (
    <>
      <div className={styles.body} data-negocio={negocio.id} data-rubro={negocio.rubro}>
        <Sidebar {...datosMenu} usuario={{ nombre: usuario.nombre, email: usuario.email }} />
        <main className={styles.main}>
          <Pestanias {...datosMenu} />
          {children}
        </main>
        <CommandPalette />
        <CobroRapido />
      </div>
      {/* Fuera del árbol del panel: sus cambios de estado no re-renderizan las pantallas. */}
      <AgenteProvider rubro={negocio.rubro} />
    </>
  );
}
