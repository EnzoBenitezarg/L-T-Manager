'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Icono from '@/components/ui/Icono';
import styles from './Campana.module.css';

function hace(fecha) {
  const ms = Date.now() - new Date(fecha).getTime();
  const min = Math.floor(ms / 60000);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  const hs = Math.floor(min / 60);
  if (hs < 24) return `hace ${hs} h`;
  const dias = Math.floor(hs / 24);
  return `hace ${dias} d`;
}

export default function Campana({ colapsado = false }) {
  const [notificaciones, setNotificaciones] = useState([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const [abierto, setAbierto] = useState(false);
  const ref = useRef(null);

  const cargar = useCallback(async () => {
    try {
      const res = await fetch('/api/notificaciones');
      const data = await res.json();
      if (!res.ok) return;
      setNotificaciones(Array.isArray(data.notificaciones) ? data.notificaciones : []);
      setNoLeidas(Number(data.noLeidas) || 0);
    } catch {
      /* silencioso: la campana no debe romper el panel */
    }
  }, []);

  useEffect(() => {
    cargar();
    const id = setInterval(cargar, 60000);
    return () => clearInterval(id);
  }, [cargar]);

  useEffect(() => {
    if (!abierto) return undefined;
    const cerrar = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setAbierto(false);
    };
    document.addEventListener('mousedown', cerrar);
    return () => document.removeEventListener('mousedown', cerrar);
  }, [abierto]);

  const marcarTodas = async () => {
    try {
      await fetch('/api/notificaciones', { method: 'PATCH' });
      setNoLeidas(0);
      setNotificaciones((prev) => prev.map((n) => ({ ...n, leida: true })));
    } catch {
      /* sin conexión: se reintenta en el próximo ciclo */
    }
  };

  return (
    <div className={styles.wrap} ref={ref}>
      <button
        type="button"
        className={`${styles.boton} ${colapsado ? styles.compacto : ''}`}
        onClick={() => setAbierto((v) => !v)}
        aria-label={`Notificaciones${noLeidas ? ` (${noLeidas} sin leer)` : ''}`}
        aria-expanded={abierto}
      >
        <Icono nombre="bell" size={18} />
        {noLeidas > 0 && <span className={styles.badge}>{noLeidas > 9 ? '9+' : noLeidas}</span>}
        {!colapsado && <span className={styles.texto}>Avisos</span>}
      </button>

      {abierto && (
        <div className={styles.panel} role="dialog" aria-label="Notificaciones">
          <div className={styles.panelHead}>
            <span>Avisos</span>
            {noLeidas > 0 && (
              <button type="button" className={styles.marcar} onClick={marcarTodas}>
                Marcar leídas
              </button>
            )}
          </div>

          {notificaciones.length === 0 ? (
            <p className={styles.vacio}>No hay avisos por ahora.</p>
          ) : (
            <ul className={styles.lista}>
              {notificaciones.map((n) => (
                <li key={n.id} className={`${styles.item} ${n.leida ? styles.leida : ''}`}>
                  <span className={styles.itemTitulo}>{n.titulo}</span>
                  {n.cuerpo && <span className={styles.itemCuerpo}>{n.cuerpo}</span>}
                  <span className={styles.itemHora}>{hace(n.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
