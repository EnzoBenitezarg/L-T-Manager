'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Icono from '@/components/ui/Icono';
import Skeleton from '@/components/ui/Skeleton';
import { abrirCobro, useCobroHecho } from '@/lib/cobroRapido';
import styles from './Propuestas.module.css';

const ICONO = { cobrar: 'cash', fiado: 'wallet', stock: 'package' };

// "Ahora no" esconde la propuesta hasta mañana. Vive en el navegador: no toca la base.
const CLAVE_LOCAL = 'bt-hoy-ahora-no';
const hoyLocal = () => new Date().toLocaleDateString('en-CA');

function leerEscondidas() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_LOCAL) || 'null');
    return guardado?.dia === hoyLocal() && Array.isArray(guardado.claves) ? guardado.claves : [];
  } catch {
    return [];
  }
}

function guardarEscondida(clave) {
  const claves = [...new Set([...leerEscondidas(), clave])];
  try {
    localStorage.setItem(CLAVE_LOCAL, JSON.stringify({ dia: hoyLocal(), claves }));
  } catch {
    // Sin almacenamiento (modo privado): se esconde solo hasta recargar.
  }
}

// Hasta 3 cosas para resolver hoy. Salen de la base, sin IA (ver lib/hoy).
export default function Propuestas() {
  const [propuestas, setPropuestas] = useState(null);
  const [escondidas, setEscondidas] = useState([]);
  const [error, setError] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const r = await fetch('/api/hoy');
      const d = await r.json();
      if (!r.ok) throw new Error(d?.error);
      setPropuestas(Array.isArray(d.propuestas) ? d.propuestas : []);
      setError(false);
    } catch {
      setError(true);
      setPropuestas((previas) => previas ?? []);
    }
  }, []);

  useEffect(() => {
    setEscondidas(leerEscondidas());
    cargar();
  }, [cargar]);

  // Después de cobrar, la propuesta de cobro desaparece sola.
  useCobroHecho(cargar);

  const ahoraNo = (clave) => {
    guardarEscondida(clave);
    setEscondidas((e) => [...e, clave]);
  };

  const visibles = propuestas ? propuestas.filter((p) => !escondidas.includes(p.clave)) : null;

  return (
    <section className={styles.seccion} aria-labelledby="propuestas-titulo">
      <h2 className={styles.titulo} id="propuestas-titulo">Para resolver hoy</h2>

      {visibles === null ? (
        <Skeleton height="72px" radius="var(--r-lg)" />
      ) : visibles.length === 0 ? (
        <p className={styles.alDia}>
          <span className={styles.alDiaIcono} aria-hidden="true">
            <Icono nombre="check" size={16} />
          </span>
          {error
            ? 'No pude revisar los pendientes. Vuelvo a intentar cuando recargues.'
            : 'Todo al día: no hay turnos sin cobrar, fiados viejos ni productos para reponer.'}
        </p>
      ) : (
        <ul className={styles.lista}>
          {visibles.map((p) => (
            <li key={p.clave} className={styles.fila}>
              <span className={`${styles.icono} ${styles[p.tipo] || ''}`} aria-hidden="true">
                <Icono nombre={ICONO[p.tipo] || 'bell'} size={18} />
              </span>
              <div className={styles.texto}>
                <p className={styles.que}>{p.titulo}</p>
                <p className={styles.detalle}>{p.detalle}</p>
              </div>
              <div className={styles.acciones}>
                <Accion propuesta={p} />
                <button type="button" className={styles.ahoraNo} onClick={() => ahoraNo(p.clave)}>
                  Ahora no
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Accion({ propuesta: p }) {
  const { accion } = p;
  if (accion.tipo === 'cobrar') {
    return (
      <button
        type="button"
        className={styles.principal}
        onClick={() => abrirCobro(accion.turno ? { turno: accion.turno } : {})}
      >
        {p.boton}
      </button>
    );
  }
  if (accion.tipo === 'link') {
    return (
      <a href={accion.href} target="_blank" rel="noopener noreferrer" className={styles.principal}>
        <Icono nombre="whatsapp" size={16} /> {p.boton}
      </a>
    );
  }
  return (
    <Link href={accion.href} className={styles.principal}>
      {p.boton}
    </Link>
  );
}
