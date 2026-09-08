'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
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
  const [forgotLink, setForgotLink] = useState('');

  async function handleDemo() {
    setError('');
    setDemoLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'demo@ltmanager.com', password: 'demo1234' }),
      });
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
      setForgotLink(data.link);
      setForgotLoading(false);
    } catch {
      setForgotError('Error de conexión');
      setForgotLoading(false);
    }
  }

  return (
    <div className={styles.center}>
      <div className={styles.card}>
        <div className={styles.logo}>
          <div className={styles.logoMark}>L</div>
          <h1 className={styles.title}>L&T Agendas</h1>
          <p className={styles.subtitle}>Ingresá con tu cuenta de negocio o de cliente</p>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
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
          <label className={styles.label}>
            Contraseña
            <input
              type="password"
              className={styles.input}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </label>

          {error && <div className={styles.error}>{error}</div>}

          <button type="submit" className={styles.button} disabled={loading}>
            {loading ? 'Ingresando...' : 'Ingresar'}
          </button>
        </form>

        <p className={styles.switchText}>
          ¿No tenés cuenta? <Link href="/registro" className={styles.switchLink}>Crear cuenta</Link>
        </p>

        <p className={loginStyles.forgotRow}>
          ¿Olvidaste tu contraseña?{' '}
          <button type="button" className={loginStyles.forgotLink} onClick={() => setShowForgot(true)}>
            Recuperarla
          </button>
        </p>

        <div className={styles.demoBox}>
          <div className={styles.demoDivider}>o probá la demo</div>
          <button type="button" className={styles.demoBtn} onClick={handleDemo} disabled={loading || demoLoading}>
            {demoLoading ? 'Cargando demo...' : <><Icono nombre="zap" size={16} /> Probar la demo</>}
          </button>
          <p className={styles.demoHint}>Entrás con un negocio de ejemplo, sin registrarte.</p>
        </div>

        <Link href="/" className={styles.backLink}>← Volver al inicio</Link>
      </div>

      {showForgot && (
        <Modal title="¿Olvidaste tu contraseña?" onClose={() => setShowForgot(false)}>
          {forgotLink ? (
            <div className={loginStyles.forgotOk}>
              <p className={loginStyles.forgotNote}>
                Estás en modo local: copiá y abrí este link para elegir una nueva contraseña.
              </p>
              <a className={loginStyles.forgotLinkBox} href={forgotLink}>
                {window.location.origin}{forgotLink}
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
    </div>
  );
}