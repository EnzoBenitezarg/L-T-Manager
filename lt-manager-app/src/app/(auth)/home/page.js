import { redirect } from 'next/navigation';
import { getUsuario, negociosDelUsuario } from '@/lib/auth';
import { TIPOS } from '@/lib/permisos';
import { puedeEntrarAlPanel } from '@/lib/planes';
import ElegirNegocio from './elegir-negocio';
import ResumenGrupo from './resumen-grupo';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const usuario = await getUsuario();
  if (!usuario) redirect('/login');
  // Los clientes usan su portal de reservas, no el menú de negocios
  if (usuario.tipo === TIPOS.CLIENTE) redirect('/cuenta');
  // Sin plan pago vigente no se entra a ningún negocio
  if (usuario.tipo === TIPOS.NEGOCIO && !puedeEntrarAlPanel(usuario)) redirect('/plan');

  // Con varios negocios mostramos el dashboard de grupo (resumen consolidado
  // por negocio sin entrar a cada uno). Con uno solo, el flujo actual.
  const cantidadNegocios = negociosDelUsuario(usuario).length;
  if (cantidadNegocios > 1) return <ResumenGrupo usuario={usuario} />;

  return <ElegirNegocio usuario={usuario} />;
}