'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Icono from '@/components/ui/Icono';
import styles from './home.module.css';
import { RUBROS, rubroIcono } from '@/lib/navegacion';
import { TIPOS } from '@/lib/permisos';

export default function ElegirNegocio({ usuario }) {
  const router = useRouter();
  const [negocios, setNegocios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [nombre, setNombre] = useState('');
  const [rubro, setRubro] = useState('BARBERIA');
  const [error, setError] = useState('');
  const [creando, setCreando] = useState(false);

  useEffect(() => {
    fetch('/api/negocios')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d)) setNegocios(d);
        setLoading(false);
      });
  }, []);

  const esEmpleado = usuario?.tipo === TIPOS.EMPLEADO;

  async function seleccionar(id) {
    const res = await fetch(`/api/negocios/${id}`, { method: 'POST' });
    if (res.ok) {
      router.push('/dashboard');
      router.refresh();
    }
  }

  async function crearNegocio(e) {
    e.preventDefault();
    setError('');
    setCreando(true);
    try {
      const res = await fetch('/api/negocios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, rubro }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo crear el negocio');
        setCreando(false);
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Error de conexión');
      setCreando(false);
    }
  }

  function logout() {
    fetch('/api/auth/logout', { method: 'POST' }).then(() => router.push('/login'));
  }

  if (loading) return <div className={styles.page}>Cargando...</div>;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <div className={styles.logoMark}>L</div>
          <div>
            <h1 className={styles.title}>Tus negocios</h1>
            <p className={styles.welcome}>Hola, {usuario.nombre.split(' ')[0]}</p>
          </div>
        </div>
        <button className={styles.logout} onClick={logout}>Cerrar sesión</button>
      </header>

      {negocios.length === 0 && (
        <div className={styles.empty}>
          <span className={styles.emptyEmoji}><Icono nombre={esEmpleado ? 'users' : 'store'} size={40} /></span>
          <h2 className={styles.emptyTitle}>
            {esEmpleado ? 'Todavía no te sumaron a ningún negocio' : 'Todavía no creaste ningún negocio'}
          </h2>
          {esEmpleado ? (
            <p className={styles.emptyText}>
              Cuando el dueño de un negocio te agregue con tu email, va a aparecer acá y vas a poder
              arrancar. ¿No tenés cuenta todavía?{' '}
              <Link href="/registro?tipo=EMPLEADO" className={styles.emptyLink}>Crear cuenta de trabajador</Link>.
            </p>
          ) : (
            <>
              <p className={styles.emptyText}>Creá tu primer negocio para empezar a ordenar tu día a día.</p>
              <button className={`${styles.button} ${styles.emptyCta}`} onClick={() => setShowForm(true)}>
                Crear mi negocio
              </button>
            </>
          )}
        </div>
      )}

      {negocios.length > 0 && (
        <div className={styles.grid}>
          {negocios.map((n) => {
            const rubroInfo = RUBROS.find((r) => r.key === n.rubro);
            const rol = n.rolMiembro === 'DUENIO' || n.esDueño ? null : n.rolMiembro;
            return (
              <button key={n.id} className={styles.card} onClick={() => seleccionar(n.id)}>
                <div className={styles.cardEmoji}><Icono nombre={rubroIcono(n.rubro)} size={26} /></div>
                <div className={styles.cardNombre}>{n.nombre}</div>
                <div className={styles.cardRubro}>
                  {rubroInfo?.label || n.rubro}
                  {rol && <span className={styles.rolBadge}>{rol === 'EMPLEADO' ? 'Empleado' : 'Encargado'}</span>}
                </div>
                <div className={styles.entrar}>Entrar →</div>
              </button>
            );
          })}

          {!esEmpleado && (
            <button className={`${styles.card} ${styles.newCard}`} onClick={() => setShowForm(!showForm)}>
              <div className={styles.cardEmoji}><Icono nombre="plus" size={30} /></div>
              <div className={styles.cardNombre}>Nuevo negocio</div>
              <div className={styles.cardRubro}>Crear otro</div>
            </button>
          )}
        </div>
      )}

      {showForm && (
        <form className={styles.form} onSubmit={crearNegocio}>
          <h2 className={styles.formTitle}>Crear nuevo negocio</h2>
          <label className={styles.label}>
            Nombre
            <input
              className={styles.input}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Nombre del negocio"
              required
            />
          </label>
          <div className={styles.label}>Rubro</div>
          <div className={styles.rubros}>
            {RUBROS.map((r) => (
              <button
                key={r.key}
                type="button"
                className={`${styles.rubroBtn} ${rubro === r.key ? styles.rubroBtnActive : ''}`}
                onClick={() => setRubro(r.key)}
              >
                {r.emoji} {r.label}
              </button>
            ))}
          </div>
          {error && <div className={styles.error}>{error}</div>}
          <button type="submit" className={styles.button} disabled={creando}>
            {creando ? 'Creando...' : 'Crear negocio'}
          </button>
        </form>
      )}
    </div>
  );
}