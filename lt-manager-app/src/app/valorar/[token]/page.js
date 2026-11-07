'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import Icono from '@/components/ui/Icono';
import styles from './valorar.module.css';

const NOMBRES = ['', 'Muy mala', 'Mala', 'Normal', 'Buena', 'Excelente'];

export default function ValorarServicio() {
  const params = useParams();
  const token = params?.token;

  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [valoracion, setValoracion] = useState(0);
  const [comentario, setComentario] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState(false);

  useEffect(() => {
    if (!token) return;
    let activo = true;
    fetch(`/api/valorar/${token}`)
      .then(async (r) => {
        const d = await r.json();
        if (!activo) return;
        if (!r.ok) {
          setError(d.error || 'Link no válido');
          setCargando(false);
          return;
        }
        setInfo(d);
        if (d.valoracion) {
          setValoracion(d.valoracion);
          setComentario(d.comentario || '');
          setEnviada(true);
        }
        setCargando(false);
      })
      .catch(() => {
        if (activo) {
          setError('Error de conexión');
          setCargando(false);
        }
      });
    return () => {
      activo = false;
    };
  }, [token]);

  const enviar = async (e) => {
    e.preventDefault();
    if (!valoracion) {
      setError('Elegí una valoración de 1 a 5.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      const r = await fetch(`/api/valorar/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ valoracion, comentario }),
      });
      const d = await r.json();
      if (!r.ok) {
        setError(d.error || 'No se pudo guardar la valoración');
        setEnviando(false);
        return;
      }
      setEnviada(true);
      setEnviando(false);
    } catch {
      setError('Error de conexión');
      setEnviando(false);
    }
  };

  if (cargando) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>Cargando...</div>
      </div>
    );
  }

  if (error && !info) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <span className={styles.emoji}><Icono nombre="info" size={34} /></span>
          <h1>Link inválido</h1>
          <p>{error}</p>
          <Link href="/reservar" className={styles.btn}>Buscar negocios</Link>
        </div>
      </div>
    );
  }

  if (enviada) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <span className={styles.emoji}><Icono nombre="check" size={34} /></span>
          <h1>¡Gracias por tu opinión!</h1>
          <p>
            Tu valoración (<b>{valoracion}/5</b>) quedó registrada y ayuda a
            {' '}<b>{info?.negocio}</b> a mejorar cada día.
          </p>
          <Link href="/reservar" className={styles.btn}>Volver a B&T Manager</Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <span className={styles.emoji}><Icono nombre="star" size={34} /></span>
        <h1>¿Cómo fue tu atención?</h1>
        <p>
          Hola <b>{info?.cliente}</b>! Contanos cómo te fue en <b>{info?.negocio}</b>
          {info?.servicio ? ` con ${info.servicio}.` : '.'}
        </p>

        <form onSubmit={enviar}>
          <div className={styles.rotulo}>Valoración</div>
          <div className={styles.estrellas}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={`${styles.star} ${valoracion >= n ? styles.starOn : ''}`}
                onClick={() => {
                  setValoracion(n);
                  setError('');
                }}
                disabled={enviando}
                aria-label={`${n} ${n === 1 ? 'estrella' : 'estrellas'}`}
                aria-pressed={valoracion >= n}
              >
                <Icono
                  nombre="star"
                  size={30}
                  fill={valoracion >= n ? 'currentColor' : 'none'}
                  strokeWidth={valoracion >= n ? 0 : 2}
                />
              </button>
            ))}
          </div>
          {valoracion > 0 && <div className={styles.starLabel}>{NOMBRES[valoracion]}</div>}

          <label className={styles.rotulo} htmlFor="comentario">Comentario (opcional)</label>
          <textarea
            id="comentario"
            className={styles.textarea}
            rows={4}
            maxLength={1000}
            placeholder="¿Querés contarle algo más al negocio?"
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            disabled={enviando}
          />

          {error && <p className={styles.error} role="alert">{error}</p>}

          <button type="submit" className={styles.btn} disabled={enviando || !valoracion}>
            {enviando ? 'Enviando...' : 'Enviar'}
          </button>
        </form>

        <Link href="/reservar" className={styles.linkVolver}>← Volver a B&T Manager</Link>
      </div>
    </div>
  );
}