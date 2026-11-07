'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import Bichito from './Bichito';

// El runtime de Rive solo se descarga si hay archivo y bandera activa.
const TitoRive = dynamic(() => import('./TitoRive'), { ssr: false });

export default function Mascota({ estado = 'reposo' }) {
  const [usarRive, setUsarRive] = useState(false);

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_AGENTE_RIVE !== '1') return undefined;
    let vivo = true;

    fetch('/rive/tito.riv', { method: 'HEAD' })
      .then((res) => {
        if (vivo && res.ok) setUsarRive(true);
      })
      .catch(() => null);

    return () => {
      vivo = false;
    };
  }, []);

  if (usarRive) return <TitoRive estado={estado} />;

  // Respaldo: el mismo Tito en SVG, sin red ni runtime.
  return <Bichito estado={estado} />;
}
