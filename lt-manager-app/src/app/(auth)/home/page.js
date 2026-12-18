import { redirect } from 'next/navigation';
import { getUsuario, negociosDelUsuario } from '@/lib/auth';
import { TIPOS } from '@/lib/permisos';
import { debeElegirPlan } from '@/lib/planes';
import ElegirNegocio from './elegir-negocio';
import ResumenGrupo from './resumen-grupo';
import AvisoEmail from '@/components/ui/AvisoEmail';
import { emailVerificado } from '@/lib/identidad';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const usuario = await getUsuario();
  if (!usuario) redirect('/login');
  // Los clientes usan su portal de reservas, no el menú de negocios
  if (usuario.tipo === TIPOS.CLIENTE) redirect('/cuenta');
  // Sin plan pago vigente no se entra a ningún negocio
  if (debeElegirPlan(usuario)) redirect('/plan');

  // Con varios negocios mostramos el dashboard de grupo (resumen consolidado
  // por negocio sin entrar a cada uno). Con uno solo, el flujo actual.
  const cantidadNegocios = negociosDelUsuario(usuario).length;
  const vista =
    cantidadNegocios > 1 ? <ResumenGrupo usuario={usuario} /> : <ElegirNegocio usuario={usuario} />;

  return (
    <>
      {!emailVerificado(usuario) && <AvisoEmail email={usuario.email} />}
      {vista}
    </>
  );
}