'use client';

import Bichito from './Bichito';
import { formaDeRubro } from '@/lib/agente/formaMilo';

// Milo dibujado en SVG: sin librerías ni descargas extra.
// Toma la forma del rubro: en un gimnasio es una pesa, en una cafetería una taza.
export default function Mascota({ estado = 'reposo', rubro }) {
  return <Bichito estado={estado} forma={formaDeRubro(rubro)} />;
}
