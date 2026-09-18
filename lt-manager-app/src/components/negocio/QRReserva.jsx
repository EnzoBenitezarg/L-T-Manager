'use client';

import { useCallback, useEffect, useState } from 'react';
import Button from '@/components/ui/Button';
import styles from './QRReserva.module.css';

export default function QRReserva() {
  const [qr, setQr] = useState(null);
  const [error, setError] = useState(false);

  const fetchQr = useCallback(async () => {
    try {
      const res = await fetch('/api/qr');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'error');
      setQr(json);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => { fetchQr(); }, [fetchQr]);

  if (error) {
    return <div className={styles.hint}>No se pudo generar el QR.</div>;
  }
  if (!qr) {
    return <div className={styles.hint}>Generando QR...</div>;
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.preview}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.img} src={qr.dataUrl} alt="QR para reservar turnos" width={200} height={200} />
        <span className={styles.marca}>Reservá desde el celular</span>
      </div>

      <div className={styles.acciones}>
        <Button
          type="button"
          size="sm"
          onClick={() => window.print()}
        >
          Imprimir
        </Button>
        <a className={styles.descarga} href={qr.dataUrl} download="qr-reserva.png">
          Descargar PNG
        </a>
      </div>

      <code className={styles.url}>{qr.url}</code>
    </div>
  );
}
