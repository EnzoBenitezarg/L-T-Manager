'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import Icono from '@/components/ui/Icono';
import styles from './checkin.module.css';

export default function CheckinTurno() {
  const params = useParams();

  const [turno, setTurno] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [listo, setListo] = useState(false);

  const token = params?.token;

  useEffect(() => {
    if (!token) return;
    let activo = true;
    fetch(`/api/confirmar/${token}`)
      .then(async (r) => {
        const d = await r.json();
        if (!activo) return;
        if (!r.ok) {
          setError(d.error || 'No se pudo cargar el turno');
          setCargando(false);
          return;
        }
        setTurno(d.turno);
        setCargando(false);
      })
      .catch(() => {
        if (activo) { setError('Error de conexión'); setCargando(false); }
      });
    return () => { activo = false; };
  }, [token]);

  const registrarLlegada = async () => {
    setProcesando(true);
    setError('');
    try {
      const r = await fetch(`/api/confirmar/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'checkin' }),
      });
      const d = await r.json();
      if (!r.ok) {
        setError(d.error || 'No se pudo registrar la llegada');
        setProcesando(false);
        return;
      }
      setListo(true);
      setTurno((t) => ({ ...t, checkinAt: new Date().toISOString() }));
      setProcesando(false);
    } catch {
      setError('Error de conexión');
      setProcesando(false);
    }
  };

  const fecha = turno ? new Date(turno.fecha) : null;
  const dia = fecha ? fecha.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  const hora = fecha ? fecha.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
  const resuelto = turno && ['COMPLETADO', 'CANCELADO', 'NO_SHOW'].includes(turno.estado);
  const yaLlego = !!turno?.checkinAt;

  if (cargando) return <div className={styles.page}><div className={styles.card}>Cargando...</div></div>;

  if (error && !turno) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <span className={styles.icono}><Icono nombre="link" size={34} /></span>
          <h1>Link de llegada inválido</h1>
          <p>{error}</p>
          <Link href="/reservar" className={styles.btn}>Buscar negocios</Link>
        </div>
      </div>
    );
  }

  if (listo || yaLlego) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <span className={styles.icono}><Icono nombre="check" size={34} /></span>
          <h1>¡Llegada registrada!</h1>
          <p>Hola <b>{turno.cliente}</b>, ya avisamos en <b>{turno.negocio}</b> que estás acá. Te atienden en breve.</p>
          {!resuelto && (
            <div className={styles.datos}>
              <span><b>Servicio:</b> {turno.servicio}</span>
              <span><b>Día:</b> {dia}</span>
              <span><b>Hora:</b> {hora}</span>
            </div>
          )}
          <Link href="/reservar" className={styles.linkVolver}>Volver a B&T Manager</Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <span className={styles.icono}><Icono nombre="mapPin" size={34} /></span>
        <h1>{turno.negocio}</h1>
        {resuelto ? (
          <p>Este turno ya fue {turno.estado === 'COMPLETADO' ? 'atendido' : 'cancelado'}, así que no hace falta registrar la llegada.</p>
        ) : (
          <>
            <p>Hola <b>{turno.cliente}</b>! Si estás en el local, tocá el botón para avisar que llegaste:</p>
            <div className={styles.datos}>
              <span><b>Servicio:</b> {turno.servicio}</span>
              <span><b>Día:</b> {dia}</span>
              <span><b>Hora:</b> {hora}</span>
            </div>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <button className={styles.btn} onClick={registrarLlegada} disabled={procesando}>
              {procesando ? 'Registrando...' : (<><Icono nombre="check" size={18} /> Registrar mi llegada</>)}
            </button>
          </>
        )}
        <Link href="/reservar" className={styles.linkVolver}>Volver a B&T Manager</Link>
      </div>
    </div>
  );
}