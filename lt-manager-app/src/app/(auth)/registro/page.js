'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import AuthShell from '@/components/auth/AuthShell';
import Icono from '@/components/ui/Icono';
import styles from '../auth.module.css';
import { RUBROS } from '@/lib/navegacion';
import { TIPOS } from '@/lib/permisos';

const TIPO_OPTIONS = [
  {
    key: TIPOS.NEGOCIO,
    icono: 'store',
    titulo: 'Negocio',
    texto: 'Administro mi negocio: turnos, caja, clientes y equipo.',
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
  const esGoogle = searchParams.get('google') === '1';

  const [tipo, setTipo] = useState(tipoInicial);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [negocioNombre, setNegocioNombre] = useState('');
  const [rubro, setRubro] = useState('BARBERIA');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [terminos, setTerminos] = useState(false);

  const esNegocio = tipo === TIPOS.NEGOCIO;
  const opcionActiva = TIPO_OPTIONS.find((t) => t.key === tipo);
  // La demo no se ofrece en producción salvo que el build la habilite.
  const demoVisible = process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_DEMO === '1';

  async function entrarDemo() {
    if (!demoVisible) return;
    setError('');
    setDemoLoading(true);
    try {
      const res = await fetch('/api/auth/demo', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo entrar a la demo');
        setDemoLoading(false);
        return;
      }
      if (data.tipo === TIPOS.CLIENTE) {
        router.push('/cuenta');
      } else if (data.tipo === TIPOS.EMPLEADO) {
        router.push('/home');
      } else if (!data.planConfirmado) {
        router.push('/plan');
      } else {
        router.push('/dashboard');
      }
      router.refresh();
    } catch {
      setError('Error de conexión');
      setDemoLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(esGoogle ? '/api/auth/google/completar' : '/api/auth/registro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          esGoogle
            ? { tipo, negocioNombre, rubro, aceptoTerminos: terminos }
            : { nombre, email, password, negocioNombre, rubro, tipo, aceptoTerminos: terminos }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo crear la cuenta');
        setLoading(false);
        return;
      }
      if (tipo === TIPOS.NEGOCIO) {
        // Con la prueba gratis activa (trial) se entra directo al panel.
        router.push(data.planConfirmado ? '/dashboard' : '/plan');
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
    <AuthShell
      kicker="Creá tu cuenta"
      titulo="Ordená tu negocio en una tarde."
      texto="Creás la cuenta, cargás un servicio y mandás tu link. No hay nada que instalar."
    >
      <h1 className={styles.title}>
        {esGoogle ? 'Terminá de crear tu cuenta' : 'Creá tu cuenta'}
      </h1>
      <p className={styles.subtitle}>
        {esGoogle
          ? 'Ingresaste con Google. Elegí cómo vas a usar B&T Manager.'
          : 'Elegí cómo la vas a usar y completá tus datos.'}
      </p>

      <form onSubmit={handleSubmit} className={styles.form}>
        <fieldset className={styles.fieldset}>
          <legend className={styles.srOnly}>Tipo de cuenta</legend>
          <div className={styles.segmented}>
            {TIPO_OPTIONS.map((t) => (
              <label key={t.key} className={styles.segmento}>
                <input
                  type="radio"
                  name="tipo"
                  value={t.key}
                  checked={tipo === t.key}
                  onChange={() => setTipo(t.key)}
                  className={styles.srOnly}
                />
                <Icono nombre={t.icono} size={17} />
                {t.titulo}
              </label>
            ))}
          </div>
          <p className={styles.segTexto}>{opcionActiva?.texto}</p>
        </fieldset>

        {esGoogle && (
          <div className={styles.googleNotice}>
            <Icono nombre="check" size={16} /> Cuenta de Google confirmada: no hace falta
            contraseña, solo completá tus datos.
          </div>
        )}

        {!esGoogle && (
          <div className={styles.grid2}>
            <div className={styles.campo}>
              <label className={styles.labelInline} htmlFor="nombre">
                Tu nombre
              </label>
              <input
                id="nombre"
                className={styles.input}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Juan"
                autoComplete="name"
                required
              />
            </div>
            <div className={styles.campo}>
              <label className={styles.labelInline} htmlFor="email">
                Email
              </label>
              <input
                id="email"
                type="email"
                className={styles.input}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@email.com"
                autoComplete="email"
                required
              />
            </div>
          </div>
        )}

        {!esGoogle && (
          <div className={styles.campo}>
            <label className={styles.labelInline} htmlFor="password">
              Contraseña
            </label>
            <input
              id="password"
              type="password"
              className={styles.input}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
              autoComplete="new-password"
              minLength={6}
              required
            />
            <p className={styles.hint}>Mínimo 8 caracteres, con letras y números.</p>
          </div>
        )}

        {esNegocio && (
          <div className={styles.campo}>
            <label className={styles.labelInline} htmlFor="negocioNombre">
              Nombre de tu negocio
            </label>
            <input
              id="negocioNombre"
              className={styles.input}
              value={negocioNombre}
              onChange={(e) => setNegocioNombre(e.target.value)}
              placeholder="Ej: Barbería de Juan"
              required
            />
          </div>
        )}

        {esNegocio && (
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>Rubro del negocio</legend>
            <div className={styles.rubroChips}>
              {RUBROS.map((r) => (
                <label key={r.key} className={styles.rubroChip}>
                  <input
                    type="radio"
                    name="rubro"
                    value={r.key}
                    checked={rubro === r.key}
                    onChange={() => setRubro(r.key)}
                    className={styles.srOnly}
                  />
                  <Icono nombre={r.icono ?? 'store'} size={16} />
                  {r.label}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <label className={styles.terminosRow}>
          <input
            type="checkbox"
            checked={terminos}
            onChange={(e) => setTerminos(e.target.checked)}
          />
          <span>
            Acepto los{' '}
            <Link
              href="/legal/terminos"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.switchLink}
            >
              Términos y Condiciones
            </Link>{' '}
            y la{' '}
            <Link
              href="/legal/privacidad"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.switchLink}
            >
              Política de Privacidad
            </Link>
            .
          </span>
        </label>

        {error && <div className={styles.error}>{error}</div>}

        <button type="submit" className={styles.button} disabled={loading || !terminos}>
          {loading ? 'Creando cuenta...' : 'Crear cuenta'}
        </button>
      </form>

      {demoVisible && (
        <div className={styles.demo}>
          <div>
            <p className={styles.demoTitle}>¿Querés verlo antes?</p>
            <p className={styles.demoText}>
              Entrá a una cuenta con turnos, cobros y clientes de ejemplo ya cargados.
            </p>
          </div>
          <button
            type="button"
            className={styles.demoBtn}
            onClick={entrarDemo}
            disabled={loading || demoLoading}
          >
            <span>
              <Icono nombre="eye" size={16} />
              {demoLoading ? 'Entrando...' : 'Entrar a la demo'}
            </span>
          </button>
        </div>
      )}

      <p className={styles.switchText}>
        ¿Ya tenés cuenta?{' '}
        <Link href="/login" className={styles.switchLink}>
          Iniciar sesión
        </Link>
      </p>
    </AuthShell>
  );
}

export default function RegistroPage() {
  return (
    <Suspense fallback={null}>
      <RegistroForm />
    </Suspense>
  );
}
