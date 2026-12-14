'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AuthShell from '@/components/auth/AuthShell';
import { BotonGoogle, CampoClave, useGoogleHabilitado, destinoSegunTipo } from '@/components/auth/piezas';
import Icono from '@/components/ui/Icono';
import s from '@/components/auth/cuenta.module.css';

const ERRORES_GOOGLE = {
  google_no_config: 'El acceso con Google todavía no está configurado. Entrá con tu email.',
  google_denied: 'Cancelaste el acceso con Google. Probá de nuevo o entrá con tu email.',
  google_fallo: 'No pudimos entrar con Google. Probá de nuevo en un momento.',
  google_email: 'Esa cuenta de Google no tiene el email verificado.',
};

// La demo es para desarrollo: en producción solo aparece si el build la habilita.
const DEMO_VISIBLE = process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_DEMO === '1';

// Un solo ingreso para dueños, empleados y clientes: el servidor sabe quién es
// cada uno y lo lleva a su pantalla. No hace falta preguntar.
export default function LoginPage() {
  const router = useRouter();
  const google = useGoogleHabilitado();
  const [vista, setVista] = useState('ingresar'); // ingresar | olvide
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [entrandoDemo, setEntrandoDemo] = useState(false);
  const [olvide, setOlvide] = useState({ enviado: false, link: '', error: '', cargando: false });

  function entrar(data) {
    router.push(destinoSegunTipo(data.tipo, data.planConfirmado));
    router.refresh();
  }

  async function entrarDemo() {
    if (!DEMO_VISIBLE) return;
    setError('');
    setEntrandoDemo(true);
    try {
      const res = await fetch('/api/auth/demo', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo entrar a la demo.');
      entrar(data);
    } catch (e) {
      setError(e.message === 'Failed to fetch' ? 'Sin conexión. Revisá internet y probá de nuevo.' : e.message);
      setEntrandoDemo(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errorGoogle = ERRORES_GOOGLE[params.get('error')];
    if (errorGoogle) setError(errorGoogle);
    // "Ver la demo" de la landing llega con ?demo=1 y entra directo.
    if (params.get('demo') === '1') entrarDemo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function ingresar(e) {
    e.preventDefault();
    setError('');
    setCargando(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No pudimos iniciar sesión.');
      entrar(data);
    } catch (e) {
      setError(e.message === 'Failed to fetch' ? 'Sin conexión. Revisá internet y probá de nuevo.' : e.message);
      setCargando(false);
    }
  }

  async function pedirLink(e) {
    e.preventDefault();
    setOlvide((o) => ({ ...o, error: '', cargando: true }));
    try {
      const res = await fetch('/api/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No pudimos mandar el link.');
      setOlvide({ enviado: true, link: data.link || '', error: '', cargando: false });
    } catch (e) {
      setOlvide((o) => ({ ...o, error: e.message, cargando: false }));
    }
  }

  if (vista === 'olvide') {
    return (
      <AuthShell>
        <div className={s.navPasos}>
          <button type="button" className={s.atras} onClick={() => setVista('ingresar')}>
            <Icono nombre="arrowLeft" size={20} /> Volver a ingresar
          </button>
        </div>
        <h1 className={s.titulo}>Cambiá tu contraseña</h1>
        <p className={s.bajada}>Te mandamos un link a tu email para elegir una nueva.</p>

        <div className={s.caja}>
          {olvide.enviado ? (
            <div className={s.form}>
              <p className={s.aviso} role="status">
                <strong>Listo, revisá tu email.</strong>
                Si no lo ves en unos minutos, mirá en la carpeta de spam.
              </p>
              {olvide.link && (
                <p className={s.ayuda}>
                  Estás en modo local: <a href={olvide.link}>abrí este link</a> para elegir la contraseña.
                </p>
              )}
            </div>
          ) : (
            <form onSubmit={pedirLink} className={s.form}>
              <div className={s.campo}>
                <label className={s.etiqueta} htmlFor="email-olvide">
                  Tu email
                </label>
                <input
                  id="email-olvide"
                  type="email"
                  className={s.input}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
              {olvide.error && (
                <p className={s.error} role="alert">
                  {olvide.error}
                </p>
              )}
              <button type="submit" className={s.boton} disabled={olvide.cargando}>
                {olvide.cargando ? 'Mandando…' : 'Mandarme el link'}
              </button>
            </form>
          )}
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <h1 className={s.titulo}>Ingresá a tu cuenta</h1>
      <p className={s.bajada}>Dueños, empleados y clientes entran por acá.</p>

      <div className={s.caja}>
        {google && (
          <>
            <BotonGoogle />
            <p className={s.separador}>o con tu email</p>
          </>
        )}

        <form onSubmit={ingresar} className={s.form}>
          <div className={s.campo}>
            <label className={s.etiqueta} htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              className={s.input}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@email.com"
              autoComplete="email"
              required
            />
          </div>

          <CampoClave
            id="password"
            valor={password}
            onCambio={setPassword}
            extraCabeza={
              <button type="button" className={`${s.enlace} ${s.enlaceChico}`} onClick={() => setVista('olvide')}>
                Me la olvidé
              </button>
            }
          />

          {error && (
            <p className={s.error} role="alert">
              {error}
            </p>
          )}

          <button type="submit" className={s.boton} disabled={cargando || entrandoDemo}>
            {cargando ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
      </div>

      <p className={s.pieForm}>
        ¿Primera vez?{' '}
        <Link href="/registro" className={s.enlace}>
          Creá tu cuenta
        </Link>
      </p>

      {DEMO_VISIBLE && (
        <div className={s.demo}>
          <p>¿Solo querés mirar?</p>
          <button type="button" className={s.enlace} onClick={entrarDemo} disabled={cargando || entrandoDemo}>
            {entrandoDemo ? 'Entrando…' : 'Entrar a la demo'}
          </button>
        </div>
      )}
    </AuthShell>
  );
}

