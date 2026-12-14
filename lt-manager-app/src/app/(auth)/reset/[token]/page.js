'use client';

import Marca from '@/components/ui/Marca';
import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import authStyles from '../../auth.module.css';
import styles from './[token].module.css';

export default function ResetPasswordPage() {
  const params = useParams();
  const [password, setPassword] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [exito, setExito] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres');
      return;
    }
    if (password !== confirmacion) {
      setError('Las contraseñas no coinciden');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: params?.token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo restablecer la contraseña');
        setLoading(false);
        return;
      }
      setExito(true);
    } catch {
      setError('Error de conexión');
      setLoading(false);
    }
  }

  if (exito) {
    return (
      <div className={authStyles.center}>
        <div className={authStyles.card}>
          <div className={authStyles.logo}>
            <div className={authStyles.logoMark}><Marca /></div>
            <h1 className={authStyles.title}>Contraseña actualizada</h1>
            <p className={authStyles.subtitle}>Ya podés ingresar con tu nueva contraseña</p>
          </div>
          <Link href="/login" className={styles.okBtn}>Ir a ingresar</Link>
        </div>
      </div>
    );
  }

  return (
    <div className={authStyles.center}>
      <div className={authStyles.card}>
        <div className={authStyles.logo}>
          <div className={authStyles.logoMark}><Marca /></div>
          <h1 className={authStyles.title}>Nueva contraseña</h1>
          <p className={authStyles.subtitle}>Elegí una nueva contraseña para tu cuenta</p>
        </div>

        <form onSubmit={handleSubmit} className={authStyles.form}>
          <label className={authStyles.label}>
            Nueva contraseña
            <input
              type="password"
              className={authStyles.input}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
              required
            />
          </label>
          <label className={authStyles.label}>
            Confirmar contraseña
            <input
              type="password"
              className={authStyles.input}
              value={confirmacion}
              onChange={(e) => setConfirmacion(e.target.value)}
              placeholder="Repetí la contraseña"
              required
            />
          </label>

          {error && <div className={authStyles.error}>{error}</div>}

          <button type="submit" className={authStyles.button} disabled={loading}>
            {loading ? 'Guardando...' : 'Guardar contraseña'}
          </button>
        </form>
      </div>
    </div>
  );
}