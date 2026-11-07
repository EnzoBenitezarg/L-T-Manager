'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Icono from '@/components/ui/Icono';
import { RUBROS, rubroIcono } from '@/lib/navegacion';
import { TIPOS } from '@/lib/permisos';
import { formatearMonto } from '@/lib/formato';
import styles from './home.module.css';
import resumen from './resumen-grupo.module.css';

// Panel de grupo: resumen consolidado de todos los negocios del usuario.
// Por cada negocio se muestra nombre, ingresos del mes, ventas del mes,
// deudores totales y alertas; al entrar se activa como negocio activo.
export default function ResumenGrupo({ usuario }) {
  const router = useRouter();
  const [negocios, setNegocios] = useState(null);
  const [error, setError] = useState('');
  const [entrando, setEntrando] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [nombre, setNombre] = useState('');
  const [rubro, setRubro] = useState('BARBERIA');
  const [creando, setCreando] = useState(false);

  const esEmpleado = usuario?.tipo === TIPOS.EMPLEADO;

  useEffect(() => {
    fetch('/api/grupo')
      .then((r) => r.json())
      .then((d) => {
        if (!Array.isArray(d?.negocios)) throw new Error('respuesta inválida');
        setNegocios(d.negocios);
      })
      .catch(() => {
        setNegocios([]);
        setError('No se pudo cargar el resumen de tus negocios');
      });
  }, []);

  async function entrar(id) {
    setEntrando(id);
    try {
      const res = await fetch(`/api/negocios/${id}`, { method: 'POST' });
      if (!res.ok) throw new Error('entrar');
      router.push('/dashboard');
      router.refresh();
    } catch {
      setEntrando(null);
      setError('No se pudo entrar al negocio');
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

  const alertasDe = (a) => {
    if (!a || a.total === 0) return [];
    const items = [];
    if (a.stockBajo > 0) items.push({ count: a.stockBajo, label: 'stock bajo', icono: 'package' });
    if (a.vencimientos > 0) items.push({ count: a.vencimientos, label: 'vencen pronto', icono: 'clock' });
    if (a.feedbackNuevo > 0) items.push({ count: a.feedbackNuevo, label: 'feedback nuevo', icono: 'message' });
    if (a.cajasSinCerrar > 0) items.push({ count: a.cajasSinCerrar, label: 'cajas sin cerrar', icono: 'lock' });
    return items;
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <div className={styles.logoMark}>L</div>
          <div>
            <h1 className={styles.title}>Tu grupo de negocios</h1>
            <p className={styles.welcome}>Hola, {usuario.nombre.split(' ')[0]}</p>
          </div>
        </div>
        <button className={styles.logout} onClick={logout}>Cerrar sesión</button>
      </header>

      <p className={resumen.intro}>
        Resumen de cada negocio del mes en curso. Elegí uno para entrar a su panel.
      </p>

      <p className={styles.grupoLinkRow}>
        <Link href="/grupo" className={styles.grupoLink}>Comparar locales</Link>
      </p>

      {error && <div className={styles.error}>{error}</div>}

      {negocios === null ? (
        <div className={resumen.grid} aria-hidden="true">
          {[0, 1].map((i) => (
            <div key={i} className={resumen.card}>
              <div className={resumen.skeletonNombre} />
              <div className={resumen.skeletonStats}>
                <div className={resumen.skeletonLine} />
                <div className={resumen.skeletonLine} />
                <div className={resumen.skeletonLine} />
              </div>
            </div>
          ))}
        </div>
      ) : negocios.length === 0 ? (
        <div className={styles.empty}>
          <span className={styles.emptyEmoji}><Icono nombre={esEmpleado ? 'users' : 'store'} size={40} /></span>
          <h2 className={styles.emptyTitle}>Todavía no hay negocios</h2>
        </div>
      ) : (
        <div className={resumen.grid}>
          {negocios.map((n) => {
            const rubroInfo = RUBROS.find((r) => r.key === n.rubro);
            const rol = n.rolMiembro === 'DUENIO' || n.esDueño ? null : n.rolMiembro;
            const alertas = alertasDe(n.alertas);
            const ocupado = entrando === n.id;
            return (
              <div key={n.id} className={resumen.card}>
                <button
                  type="button"
                  className={resumen.cardHead}
                  onClick={() => entrar(n.id)}
                  disabled={ocupado}
                >
                  <span className={resumen.cardIcon}>
                    <Icono nombre={rubroIcono(n.rubro)} size={22} />
                  </span>
                  <span className={resumen.cardInfo}>
                    <span className={resumen.cardNombre}>{n.nombre}</span>
                    <span className={resumen.cardRubro}>
                      {rubroInfo?.label || n.rubro}
                      {rol && (
                        <span className={styles.rolBadge}>{rol === 'EMPLEADO' ? 'Empleado' : 'Encargado'}</span>
                      )}
                    </span>
                  </span>
                </button>

                <div className={resumen.stats}>
                  <div className={resumen.stat}>
                    <span className={resumen.statLabel}>Ingresos del mes</span>
                    <span className={resumen.statValor}>{formatearMonto(n.ingresosMes)}</span>
                  </div>
                  <div className={resumen.stat}>
                    <span className={resumen.statLabel}>Ventas del mes</span>
                    <span className={resumen.statValor}>{formatearMonto(n.ventasMes)}</span>
                  </div>
                  <div className={resumen.stat}>
                    <span className={resumen.statLabel}>Deudores (fiado)</span>
                    <span className={`${resumen.statValor} ${Number(n.deudoresTotal) > 0 ? resumen.statDeuda : ''}`}>
                      {formatearMonto(n.deudoresTotal)}
                    </span>
                  </div>
                </div>

                {alertas.length > 0 && (
                  <div className={resumen.alertas}>
                    {alertas.map((a) => (
                      <span key={a.label} className={resumen.alertaPill}>
                        <Icono nombre={a.icono} size={13} /> {a.count} {a.label}
                      </span>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  className={resumen.entrar}
                  onClick={() => entrar(n.id)}
                  disabled={ocupado}
                >
                  {ocupado ? 'Entrando...' : 'Ver negocio'}
                  {!ocupado && <Icono nombre="arrowRight" size={15} />}
                </button>
              </div>
            );
          })}

          {!esEmpleado && (
            <button
              type="button"
              className={`${resumen.card} ${resumen.newCard}`}
              onClick={() => setShowForm(!showForm)}
            >
              <div className={resumen.cardIcon}><Icono nombre="plus" size={26} /></div>
              <div className={resumen.cardNombre}>Nuevo negocio</div>
              <div className={resumen.cardRubro}>Crear otro</div>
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