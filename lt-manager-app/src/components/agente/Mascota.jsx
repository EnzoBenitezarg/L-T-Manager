'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import Bichito from './Bichito';

// El runtime de Rive solo se descarga si hay archivo y bandera activa.
const MiloRive = dynamic(() => import('./MiloRive'), { ssr: false });

export default function Mascota({ estado = 'reposo' }) {
  const [usarRive, setUsarRive] = useState(false);

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_AGENTE_RIVE !== '1') return undefined;
    let vivo = true;

    fetch('/rive/milo.riv', { method: 'HEAD' })
      .then((res) => {
        if (vivo && res.ok) setUsarRive(true);
      })
      .catch(() => null);

    return () => {
      vivo = false;
    };
  }, []);

  if (usarRive) return <MiloRive estado={estado} />;

  // Respaldo: el mismo Milo en SVG, sin red ni runtime.
  return <Bichito estado={estado} />;
}


