'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';

export default function PresupuestoPDFBtn({ presupuesto, size = 'sm' }) {
  const [cargando, setCargando] = useState(false);

  const generar = async () => {
    setCargando(true);
    try {
      const { generatePresupuestoPDF, datosNegocio } = await import('@/lib/pdf');
      const negocio = await datosNegocio();
      generatePresupuestoPDF(presupuesto, negocio);
    } finally {
      setCargando(false);
    }
  };

  return (
    <Button variant="ghost" size={size} type="button" disabled={cargando} onClick={generar}>
      {cargando ? 'Generando...' : 'PDF'}
    </Button>
  );
}
