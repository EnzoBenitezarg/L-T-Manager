'use client';

import { useEffect } from 'react';
import { useRive } from '@rive-app/react-canvas';

// Estados que la máquina de estados de Rive tiene que exponer como booleanos.
// El nombre `senalando` evita la tilde en el archivo .riv.
const ESTADOS = [
  'reposo',
  'caminando',
  'senalando',
  'tocando',
  'pensando',
  'feliz',
  'alerta',
  'dormido',
];

export default function MiloRive({ estado = 'reposo' }) {
  const { rive, RiveComponent } = useRive({
    src: '/rive/milo.riv',
    stateMachines: 'estado',
    autoplay: true,
  });

  useEffect(() => {
    if (!rive) return;
    const entradas = rive.stateMachineInputs('estado') || [];
    const activo = estado === 'señalando' ? 'senalando' : estado;

    for (const entrada of entradas) {
      if (!ESTADOS.includes(entrada.name)) continue;
      if (typeof entrada.value !== 'boolean') continue;
      entrada.value = entrada.name === activo;
    }
  }, [rive, estado]);

  return (
    <div style={{ width: '100%', height: '100%' }} aria-hidden="true">
      <RiveComponent style={{ width: '100%', height: '100%' }} />
    </div>
  );
}

