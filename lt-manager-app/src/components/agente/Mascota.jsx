'use client';

import Bichito from './Bichito';
import { formaDeRubro } from '@/lib/agente/formaMilo';
import { useFormaMilo } from '@/lib/formaMiloElegida';

// Milo toma la forma del rubro: en un gimnasio es una pesa, en una cafetería una taza.
export default function Mascota({ estado = 'reposo', rubro, mini = false }) {
  const elegida = useFormaMilo();
  return <Bichito estado={estado} forma={elegida === 'rubro' ? formaDeRubro(rubro) : 'base'} mini={mini} />;
}
