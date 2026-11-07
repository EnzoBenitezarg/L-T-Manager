'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';

export default function ReciboAbonoBtn({ deuda, abono, size = 'sm' }) {
  const [cargando, setCargando] = useState(false);

  const generar = async () => {
    setCargando(true);
    try {
      const { generateReciboAbonoPDF, datosNegocio } = await import('@/lib/pdf');
      const negocio = await datosNegocio();
      generateReciboAbonoPDF(deuda, abono, negocio);
    } finally {
      setCargando(false);
    }
  };

  return (
    <Button variant="ghost" size={size} type="button" disabled={cargando} onClick={generar}>
      {cargando ? 'Generando...' : 'Recibo de abono'}
    </Button>
  );
}