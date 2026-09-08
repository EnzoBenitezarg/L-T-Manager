'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Icono from '@/components/ui/Icono';
import styles from '../auth.module.css';
import { RUBROS } from '@/lib/navegacion';
import { TIPOS } from '@/lib/permisos';

const TIPO_OPTIONS = [
  {
    key: TIPOS.NEGOCIO,
    icono: 'store',
    titulo: 'Negocio',
    texto: 'Administro mi negocio: turnos, caja y equipo.',
  },
  {
    key: TIPOS.EMPLEADO,
    icono: 'user',
    titulo: 'Trabajador',
    texto: 'Trabajo en un negocio que me agregó por email.',
  },
  {
    key: TIPOS.CLIENTE,
    icono: 'calendar',
    titulo: 'Cliente',
    texto: 'Reservo turnos y sigo mis citas online.',
  },
];

function RegistroForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tipoInicial = TIPOS[searchParams.get('tipo')] || TIPOS.NEGOCIO;

  const [tipo, setTipo] = useState(tipoInicial);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [negocioNombre, setNegocioNombre] = useState('');
  const [rubro, setRubro] = useState('BARBERIA');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const esNegocio = tipo === TIPOS.NEGOCIO;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/registro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, email, password, negocioNombre, rubro, tipo }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo crear la cuenta');
        setLoading(false);
        return;
      }
      if (tipo === TIPOS.NEGOCIO) {
        router.push('/plan');
      } else if (tipo === TIPOS.CLIENTE) {
        router.push('/cuenta');
      } else {
        router.push('/home');
      }
      router.refresh();
    } catch {
      setError('Error de conexión');
      setLoading(false);
    }
  }

  return (
    <div className={styles.center}>
      <div className={styles.cardWide}>
        <div className={styles.logo}>
          <div className={styles.logoMark}>L</div>
          <h1 className={styles.title}>Crear cuenta</h1>
          <p className={styles.subtitle}>Elegí cómo vas a usar L&T Agendas</p>
        </div>

        <div className={styles.tipos} role="radiogroup" aria-label="Tipo de cuenta">
          {TIPO_OPTIONS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="radio"
              aria-checked={tipo === t.key}
              className={`${styles.tipoBtn} ${tipo === t.key ? styles.tipoBtnActive : ''}`}
              onClick={() => setTipo(t.key)}
            >
              <span className={styles.tipoEmoji}><Icono nombre={t.icono} size={26} /></span>
              <span className={styles.tipoBody}>
                <span className={styles.tipoTitulo}>{t.titulo}</span>
                <span className={styles.tipoTexto}>{t.texto}</span>
              </span>
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.grid2}>
            <label className={styles.label}>
              Tu nombre
              <input
                className={styles.input}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Juan"
                required
              />
            </label>
            <label className={styles.label}>
              Email
              <input
                type="email"
                className={styles.input}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@email.com"
                required
              />
            </label>
          </div>

          <label className={styles.label}>
            Contraseña
            <input
              type="password"
              className={styles.input}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              minLength={6}
              required
            />
          </label>

          {esNegocio && (
            <>
              <label className={styles.label}>
                Nombre de tu negocio
                <input
                  className={styles.input}
                  value={negocioNombre}
                  onChange={(e) => setNegocioNombre(e.target.value)}
                  placeholder="Ej: Barbería de Juan"
                  required
                />
              </label>

              <div className={styles.label}>Rubro del negocio</div>
              <div className={styles.rubros}>
                {RUBROS.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    className={`${styles.rubroBtn} ${rubro === r.key ? styles.rubroBtnActive : ''}`}
                    onClick={() => setRubro(r.key)}
                  >
                    <span>{r.emoji}</span> {r.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {esNegocio && (
            <p className={styles.formHint}>
              ¿Sos empleado o cliente? Elegí esa opción arriba y no te pediremos un negocio.
            </p>
          )}

          {error && <div className={styles.error}>{error}</div>}

          <button type="submit" className={styles.button} disabled={loading}>
            {loading ? 'Creando...' : 'Crear cuenta'}
          </button>
        </form>

        <p className={styles.switchText}>
          ¿Ya tenés cuenta? <Link href="/login" className={styles.switchLink}>Iniciar sesión</Link>
        </p>

        <Link href="/" className={styles.backLink}>← Volver al inicio</Link>
      </div>
    </div>
  );
}

export default function RegistroPage() {
  return (
    <Suspense fallback={null}>
      <RegistroForm />
    </Suspense>
  );
}