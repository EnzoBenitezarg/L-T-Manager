'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AuthShell from '@/components/auth/AuthShell';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Icono from '@/components/ui/Icono';
import styles from '../auth.module.css';
import loginStyles from './login.module.css';
import { TIPOS } from '@/lib/permisos';

function irSegunTipo(router, tipo, planConfirmado) {
  if (tipo === TIPOS.CLIENTE) {
    router.push('/cuenta');
  } else if (tipo === TIPOS.EMPLEADO) {
    router.push('/home');
  } else if (!planConfirmado) {
    router.push('/plan');
  } else {
    router.push('/dashboard');
  }
  router.refresh();
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotEnviado, setForgotEnviado] = useState(false);
  const [forgotLink, setForgotLink] = useState('');
  const [googleHabilitado, setGoogleHabilitado] = useState(false);
  const demoEnterrado = useRef(false);

  // La cuenta de demo es solo para desarrollo: nunca se ofrece en producción.
  // Next.js reemplaza esto en build (estático por entorno), así que no se
  // filtra la demo a producción.
  const esProduccion = process.env.NODE_ENV === 'production';
  // En producción la demo solo aparece si el build la habilita con NEXT_PUBLIC_DEMO=1.
  const demoVisible = !esProduccion || process.env.NEXT_PUBLIC_DEMO === '1';
  const ERRORES_GOOGLE = {
    google_no_config: 'El acceso con Google todavía no está configurado.',
    google_denied: 'Cancelaste el acceso con Google o el pedido no fue válido. Intentá de nuevo.',
    google_fallo: 'No pudimos completar el acceso con Google. Intentá de nuevo.',
    google_email: 'Solo se permiten cuentas de Google con email verificado.',
  };

  async function handleDemo() {
    // Sin demo habilitada no hay CTA ni atajo por ?demo=1.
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
      irSegunTipo(router, data.tipo, data.planConfirmado);
    } catch {
      setError('Error de conexión');
      setDemoLoading(false);
    }
  }

  // Si llegaron con ?demo=1 (CTA "Ver la demo" del landing), entramos directo.
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const googleError = params.get('error');
      if (googleError && ERRORES_GOOGLE[googleError]) {
        setError(ERRORES_GOOGLE[googleError]);
      }
      if (params.get('demo') === '1' && demoVisible) {
        demoEnterrado.current = true;
        handleDemo();
      }
    } catch {
      // si no se puede leer la URL, se ignora
    }

    // ¿Hay credenciales de Google cargadas? (controla la vista del botón)
    fetch('/api/auth/google/meta')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setGoogleHabilitado(Boolean(data?.habilitado)))
      .catch(() => setGoogleHabilitado(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo iniciar sesión');
        setLoading(false);
        return;
      }
      irSegunTipo(router, data.tipo, data.planConfirmado);
    } catch {
      setError('Error de conexión');
      setLoading(false);
    }
  }

  async function handleForgot(e) {
    e.preventDefault();
    setForgotError('');
    setForgotLoading(true);
    try {
      const res = await fetch('/api/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setForgotError(data.error || 'No se pudo generar el link');
        setForgotLoading(false);
        return;
      }
      setForgotEnviado(true);
      setForgotLink(data.link || '');
      setForgotLoading(false);
    } catch {
      setForgotError('Error de conexión');
      setForgotLoading(false);
    }
  }

  return (
    <AuthShell
      kicker="Tu panel"
      titulo="Todo lo del día, en un solo lugar."
      texto="Turnos, cobros, clientes y stock. Entrás y seguís exactamente donde dejaste."
    >
      <h1 className={styles.title}>Ingresá a tu cuenta</h1>
      <p className={styles.subtitle}>
        Negocio, trabajador o cliente: entrás con el mismo email y contraseña.
      </p>

      {googleHabilitado && (
        <div className={loginStyles.googleBlock}>
          <a
            href="/api/auth/google"
            className={loginStyles.googleBtn}
            aria-label="Continuar con Google"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.96 10.96 0 0 0 1 12c0 1.77.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continuar con Google
          </a>
          <div className={loginStyles.googleDivider}>o con tu email</div>
        </div>
      )}

      <form onSubmit={handleSubmit} className={styles.form}>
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

        <div className={styles.campo}>
          <div className={styles.campoHead}>
            <label className={styles.labelInline} htmlFor="password">
              Contraseña
            </label>
            <button
              type="button"
              className={styles.linkSuave}
              onClick={() => setShowForgot(true)}
            >
              Me olvidé
            </button>
          </div>
          <input
            id="password"
            type="password"
            className={styles.input}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete="current-password"
            required
          />
        </div>

        {error && <div className={styles.error}>{error}</div>}

        <button type="submit" className={styles.button} disabled={loading}>
          {loading ? 'Ingresando...' : 'Ingresar'}
        </button>
      </form>

      {demoVisible && (
        <div className={styles.demo}>
          <div>
            <p className={styles.demoTitle}>¿Solo querés mirar?</p>
            <p className={styles.demoText}>
              Entrá a una cuenta con turnos, cobros y clientes de ejemplo ya cargados.
            </p>
          </div>
          <button
            type="button"
            className={styles.demoBtn}
            onClick={handleDemo}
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
        ¿No tenés cuenta?{' '}
        <Link href="/registro" className={styles.switchLink}>
          Crear cuenta
        </Link>
      </p>

      <p className={styles.switchText}>
        <Link href="/" className={styles.switchLink}>
          ← Volver al inicio
        </Link>
      </p>

      {showForgot && (
        <Modal title="¿Olvidaste tu contraseña?" onClose={() => setShowForgot(false)}>
          {forgotEnviado && !forgotLink ? (
            <div className={loginStyles.forgotOk}>
              <p className={loginStyles.forgotNote}>
                Te enviamos un email con el link para cambiar la contraseña. Revisá también el spam.
              </p>
            </div>
          ) : forgotLink ? (
            <div className={loginStyles.forgotOk}>
              <p className={loginStyles.forgotNote}>
                Estás en modo local: copiá y abrí este link para elegir una nueva contraseña.
              </p>
              <a className={loginStyles.forgotLinkBox} href={forgotLink}>
                {window.location.origin}
                {forgotLink}
              </a>
            </div>
          ) : (
            <form onSubmit={handleForgot} className={loginStyles.forgotForm}>
              <Input
                label="Email"
                type="email"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="tu@email.com"
                required
              />
              {forgotError && <div className={styles.error}>{forgotError}</div>}
              <button type="submit" className={styles.button} disabled={forgotLoading}>
                {forgotLoading ? 'Generando...' : 'Generar link'}
              </button>
            </form>
          )}
        </Modal>
      )}
    </AuthShell>
  );
}
