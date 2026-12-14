'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Icono from '@/components/ui/Icono';
import styles from './negocio.module.css';

const src = (negocioId, id, tam) => `/api/publico/${negocioId}/fotos/${id}-${tam}.avif`;

// ¿Pantalla de compu? Se decide en el navegador para cargar una sola galería.
const ANCHO = '(min-width: 720px)';
const suscribir = (aviso) => {
  const m = window.matchMedia(ANCHO);
  m.addEventListener('change', aviso);
  return () => m.removeEventListener('change', aviso);
};
const useEsAncho = () => useSyncExternalStore(suscribir, () => window.matchMedia(ANCHO).matches, () => false);

// Mosaico: una foto grande y hasta cuatro chicas. La última invita a ver todas.
function Mosaico({ fotos, negocioId, onAbrir }) {
  const vista = fotos.slice(0, 5);
  return (
    <div className={`${styles.mosaico} ${styles[`mosaico${vista.length}`] || ''}`}>
      {vista.map((f, i) => {
        const ultima = i === vista.length - 1 && fotos.length > vista.length;
        return (
          <button
            key={f.id}
            type="button"
            className={styles.tesela}
            onClick={() => onAbrir(i)}
            aria-label={ultima ? `Ver las ${fotos.length} fotos` : `Ver foto ${i + 1} en grande${f.texto ? `: ${f.texto}` : ''}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src(negocioId, f.id, i === 0 ? 'g' : 'c')}
              alt={f.texto || ''}
              width={f.ancho}
              height={f.alto}
              loading={i === 0 ? 'eager' : 'lazy'}
              fetchPriority={i === 0 ? 'high' : undefined}
              decoding="async"
            />
            {ultima && <span className={styles.teselaMas}>+{fotos.length - vista.length + 1} fotos</span>}
          </button>
        );
      })}
    </div>
  );
}

// Carrusel con scroll-snap: el dedo lo mueve con la física nativa del teléfono
// (sin librerías ni saltos), y en la compu se usa con flechas o el teclado.
// Tocar una foto la abre a pantalla completa en la versión grande.
function Pista({ fotos, negocioId, onIndice, irA, onAbrir, etiqueta, grande }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    // React ignora el cambio si el índice es el mismo: no hace falta frenar el evento.
    const alMover = () => onIndice(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener('scroll', alMover, { passive: true });
    return () => el.removeEventListener('scroll', alMover);
  }, [onIndice]);

  useEffect(() => {
    const el = ref.current;
    if (!el || irA == null) return;
    const destino = irA.i * el.clientWidth;
    if (Math.abs(el.scrollLeft - destino) > 2) {
      el.scrollTo({ left: destino, behavior: irA.suave ? 'smooth' : 'instant' });
    }
  }, [irA]);

  return (
    <div ref={ref} className={grande ? styles.pistaGrande : styles.pista} tabIndex={-1} aria-label={etiqueta}>
      {fotos.map((f, i) => (
        <figure key={f.id} className={styles.diapo} aria-roledescription="foto" aria-label={`${i + 1} de ${fotos.length}`}>
          {grande ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src(negocioId, f.id, 'g')} alt={f.texto || ''} width={f.ancho} height={f.alto} loading={i === 0 ? 'eager' : 'lazy'} decoding="async" />
          ) : (
            <button type="button" className={styles.diapoBoton} onClick={() => onAbrir(i)} aria-label={`Ver foto ${i + 1} en grande${f.texto ? `: ${f.texto}` : ''}`}>
              {/* Ya es AVIF optimizado al subir: next/image la procesaría dos veces. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src(negocioId, f.id, 'g')}
                srcSet={`${src(negocioId, f.id, 'c')} 720w, ${src(negocioId, f.id, 'g')} 1600w`}
                sizes="(max-width: 720px) 100vw, 1120px"
                alt={f.texto || ''}
                width={f.ancho}
                height={f.alto}
                loading={i === 0 ? 'eager' : 'lazy'}
                fetchPriority={i === 0 ? 'high' : undefined}
                decoding="async"
              />
            </button>
          )}
          {grande && f.texto && <figcaption>{f.texto}</figcaption>}
        </figure>
      ))}
    </div>
  );
}

export default function Carrusel({ fotos, negocioId, nombre, estilo = 'carrusel' }) {
  const [indice, setIndice] = useState(0);
  const [irA, setIrA] = useState(null);
  const [abierto, setAbierto] = useState(false);
  const [irAGrande, setIrAGrande] = useState(null);
  const dialogo = useRef(null);
  const total = fotos.length;
  const esAncho = useEsAncho();
  const mosaico = estilo === 'mosaico' && esAncho && total >= 3;

  const mover = useCallback(
    (delta, enGrande) => {
      const i = Math.min(total - 1, Math.max(0, indice + delta));
      setIndice(i);
      (enGrande ? setIrAGrande : setIrA)({ i, suave: true });
    },
    [indice, total]
  );

  function abrir(i) {
    setIndice(i);
    setAbierto(true);
    dialogo.current?.showModal();
    setIrAGrande({ i, suave: false });
  }

  function cerrar() {
    dialogo.current?.close();
    alCerrar(); // no esperar al evento close: algunos navegadores lo atrasan
  }

  // Al cerrar la vista grande, el carrusel queda en la misma foto.
  function alCerrar() {
    setAbierto(false);
    setIrA({ i: indice, suave: false });
  }

  function teclas(e, enGrande) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      mover(1, enGrande);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      mover(-1, enGrande);
    }
  }

  if (!total) return null;

  return (
    <section
      className={mosaico ? styles.galeriaMosaico : styles.carrusel}
      aria-roledescription={mosaico ? undefined : 'carrusel'}
      aria-label={`Fotos de ${nombre}`}
      onKeyDown={mosaico ? undefined : (e) => teclas(e, false)}
    >
      {mosaico ? (
        <Mosaico fotos={fotos} negocioId={negocioId} onAbrir={abrir} />
      ) : (
        <Pista fotos={fotos} negocioId={negocioId} onIndice={setIndice} irA={irA} onAbrir={abrir} etiqueta="Fotos" />
      )}

      {total > 1 && !mosaico && (
        <>
          <button type="button" className={`${styles.flecha} ${styles.flechaIzq}`} onClick={() => mover(-1)} disabled={indice === 0} aria-label="Foto anterior">
            <Icono nombre="chevronLeft" size={20} />
          </button>
          <button type="button" className={`${styles.flecha} ${styles.flechaDer}`} onClick={() => mover(1)} disabled={indice === total - 1} aria-label="Foto siguiente">
            <Icono nombre="chevronRight" size={20} />
          </button>
          <div className={styles.puntos} role="group" aria-label="Elegir foto">
            {fotos.map((f, i) => (
              <button
                key={f.id}
                type="button"
                className={styles.punto}
                aria-current={i === indice ? 'true' : undefined}
                aria-label={`Foto ${i + 1}`}
                onClick={() => {
                  setIndice(i);
                  setIrA({ i, suave: true });
                }}
              />
            ))}
          </div>
          <span className={styles.cuentaFotos} aria-live="polite">
            {indice + 1} / {total}
          </span>
        </>
      )}

      <dialog ref={dialogo} className={styles.lightbox} onClose={alCerrar} onKeyDown={(e) => teclas(e, true)} aria-label={`Fotos de ${nombre}`}>
        {abierto && (
          <>
            <Pista fotos={fotos} negocioId={negocioId} onIndice={setIndice} irA={irAGrande} grande etiqueta="Fotos en grande" />
            <button type="button" className={styles.cerrarLightbox} onClick={cerrar} aria-label="Cerrar">
              <Icono nombre="x" size={22} />
            </button>
            {total > 1 && (
              <>
                <button type="button" className={`${styles.flecha} ${styles.flechaIzq} ${styles.flechaVisible}`} onClick={() => mover(-1, true)} disabled={indice === 0} aria-label="Foto anterior">
                  <Icono nombre="chevronLeft" size={22} />
                </button>
                <button type="button" className={`${styles.flecha} ${styles.flechaDer} ${styles.flechaVisible}`} onClick={() => mover(1, true)} disabled={indice === total - 1} aria-label="Foto siguiente">
                  <Icono nombre="chevronRight" size={22} />
                </button>
                <span className={`${styles.cuentaFotos} ${styles.cuentaGrande}`}>
                  {indice + 1} / {total}
                </span>
              </>
            )}
          </>
        )}
      </dialog>
    </section>
  );
}
