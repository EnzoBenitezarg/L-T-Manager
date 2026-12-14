import { redirect } from 'next/navigation';
import { getNegocioActivo } from '@/lib/auth';
import CharlaMilo from './CharlaMilo';

export default async function PaginaMilo() {
  const negocio = await getNegocioActivo();
  if (!negocio) redirect('/home');
  // La key evita que al cambiar de local quede a la vista la charla del otro.
  return <CharlaMilo key={negocio.id} rubro={negocio.rubro} />;
}
