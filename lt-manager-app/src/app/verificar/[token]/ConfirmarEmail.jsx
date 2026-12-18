'use client';

import { useState } from 'react';
import Link from 'next/link';
import Marca from '@/components/ui/Marca';
import authStyles from '../../(auth)/auth.module.css';
import styles from './verificar.module.css';

export default function ConfirmarEmail({ token }) {
  const [estado, setEstado] = useState({ cargando: false, listo: false, error: '', codigo: '' });

  async function confirmar() {
    setEstado({ cargando: true, listo: false, error: '', codigo: '' });
    try {
      const res = await fetch('/api/auth/verificar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      setEstado({ cargando: false, listo: res.ok, error: data.error || '', codigo: data.codigo || '' });
    } catch {
      setEstado({ cargando: false, listo: false, error: 'Sin conexión. Probá de nuevo.', codigo: '' });
    }
  }

  return (
    <main className={authStyles.center}>
      <div className={authStyles.card}>
        <div className={authStyles.logo}>
          <div className={authStyles.logoMark}><Marca /></div>
          <h1 className={authStyles.title}>{estado.listo ? 'Email confirmado' : 'Confirmar email'}</h1>
          <p className={authStyles.subtitle}>
            {estado.listo ? 'Ya está. Tu cuenta quedó verificada.' : 'Tocá el botón para confirmar que este correo es tuyo.'}
          </p>
        </div>
        {estado.error && <p className={styles.error} role="alert">{estado.error}</p>}
        {estado.listo || estado.codigo === 'SIN_SESION' ? (
          // /login manda a cada tipo de cuenta a su portal si ya hay sesión.
          <Link href="/login" className={styles.boton}>{estado.listo ? 'Ir a mi cuenta' : 'Ingresar'}</Link>
        ) : (
          <button type="button" className={styles.boton} onClick={confirmar} disabled={estado.cargando}>
            {estado.cargando ? 'Confirmando…' : 'Confirmar mi email'}
          </button>
        )}
      </div>
    </main>
  );
}
