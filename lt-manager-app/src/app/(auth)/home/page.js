import { redirect } from 'next/navigation';
import { getUsuario } from '@/lib/auth';
import { TIPOS } from '@/lib/permisos';
import { puedeEntrarAlPanel } from '@/lib/planes';
import ElegirNegocio from './elegir-negocio';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const usuario = await getUsuario();
  if (!usuario) redirect('/login');
  // Los clientes usan su portal de reservas, no el menú de negocios
  if (usuario.tipo === TIPOS.CLIENTE) redirect('/cuenta');
  // Sin plan pago vigente no se entra a ningún negocio
  if (usuario.tipo === TIPOS.NEGOCIO && !puedeEntrarAlPanel(usuario)) redirect('/plan');

  return <ElegirNegocio usuario={usuario} />;
}