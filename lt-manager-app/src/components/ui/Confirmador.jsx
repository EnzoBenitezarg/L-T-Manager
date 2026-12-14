'use client';

import { useEffect, useState } from 'react';
import ConfirmDialog from './ConfirmDialog';
import { conectarConfirmar } from '@/lib/confirmar';

// Va una sola vez, en el layout raíz: muestra lo que pide confirmar() de @/lib/confirmar.
export default function Confirmador() {
  const [pedido, setPedido] = useState(null);

  useEffect(() => {
    conectarConfirmar(setPedido);
    return () => conectarConfirmar(null);
  }, []);

  const responder = (valor) => {
    pedido.resolve(valor);
    setPedido(null);
  };

  return (
    <ConfirmDialog
      isOpen={!!pedido}
      title={pedido?.titulo}
      description={pedido?.detalle || 'Esto no se puede deshacer.'}
      confirmLabel={pedido?.boton}
      cancelLabel={pedido?.cancelar}
      variant={pedido?.variante}
      onConfirm={() => responder(true)}
      onClose={() => responder(false)}
    />
  );
}
