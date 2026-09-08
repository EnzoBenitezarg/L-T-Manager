'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import styles from './plan.module.css';

export default function PlanForm({ planes }) {
  const router = useRouter();
  const [seleccion, setSeleccion] = useState(planes.find((p) => p.destacado)?.key);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function elegirPlan(key, nombre) {
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: key }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo guardar el plan');
        setLoading(false);
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Error de conexión');
      setLoading(false);
    }
  }

  return (
    <div>
      <div className={styles.planes}>
        {planes.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => setSeleccion(p.key)}
            aria-pressed={seleccion === p.key}
            className={`${styles.plan} ${seleccion === p.key ? styles.planActive : ''} ${
              p.destacado ? styles.planDestacado : ''
            }`}
          >
            {p.destacado && <span className={styles.planBadge}>Más elegido</span>}
            <div className={styles.planNombre}>{p.nombre}</div>
            <div className={styles.planPrecio}>
              {p.precio} <span className={styles.planPeriodo}>{p.periodo}</span>
            </div>
            <p className={styles.planTagline}>{p.tagline}</p>
            <ul className={styles.planList}>
              {p.features.map((f) => (
                <li key={f} className={styles.planItem}>
                  <span className={styles.planCheck}>✓</span>
                  {f}
                </li>
              ))}
            </ul>
          </button>
        ))}
      </div>

      {error && <div className={styles.error}>{error}</div>}

      <button
        type="button"
        className={styles.confirmar}
        disabled={loading}
        onClick={() => {
          const p = planes.find((x) => x.key === seleccion);
          if (p) elegirPlan(p.key, p.nombre);
        }}
      >
        {loading ? 'Guardando...' : `Entrar a L&T Manager`}
      </button>

      <p className={styles.hint}>Podés cambiar de plan más adelante desde la configuración.</p>
      <Link href="/" className={styles.backLink}>
        ← Volver al inicio
      </Link>
    </div>
  );
}