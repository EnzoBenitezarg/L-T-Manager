'use client';

import { confirmar } from '@/lib/confirmar';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import styles from './cuenta/cuenta.module.css';

export default function CancelarReserva({ turnoId }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function cancelar() {
    if (!(await confirmar('¿Cancelar esta reserva?', { boton: 'Sí, cancelar', detalle: 'El horario queda libre para otra persona.' }))) return;
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`/api/cuenta/reservas/${turnoId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado: 'CANCELADO' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo cancelar la reserva');
        setLoading(false);
        return;
      }
      router.refresh();
    } catch {
      setError('Error de conexión');
      setLoading(false);
    }
  }

  return (
    <span>
      <button type="button" className={styles.cancelBtn} onClick={cancelar} disabled={loading}>
        {loading ? 'Cancelando...' : 'Cancelar'}
      </button>
      {error && <span className={styles.miniError}>{error}</span>}
    </span>
  );
}