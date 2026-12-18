'use client';

import { useEffect, useRef } from 'react';
import Sprite from './Sprite';
import { spriteMilo } from '@/lib/agente/formasPixel';
import styles from './bichito.module.css';

// Milo en pixel art: cuerpo (cambia según el rubro), cara, brazos y pies en
// capas separadas para animarlas por estado desde el CSS.
// `mini` es la mascotita: solo el cuerpo y la cara.
export default function Bichito({ estado = 'reposo', forma = 'base', mini = false }) {
  const s = spriteMilo(forma);
  const svg = useRef(null);

  // Los ojos siguen el puntero, de a un pixel.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const paso = (d) => (Math.abs(d) < 60 ? 0 : Math.sign(d));
    const mirar = (e) => {
      const r = svg.current?.getBoundingClientRect();
      if (!r?.width) return;
      svg.current.style.setProperty('--mx', `${paso(e.clientX - (r.x + r.width / 2))}px`);
      svg.current.style.setProperty('--my', `${paso(e.clientY - (r.y + r.height / 2))}px`);
    };
    window.addEventListener('pointermove', mirar, { passive: true });
    return () => window.removeEventListener('pointermove', mirar);
  }, []);

  return (
    <svg
      ref={svg}
      className={styles.bicho}
      data-estado={estado}
      data-forma={forma}
      style={s.piel ? { color: s.piel } : undefined}
      viewBox={mini ? '3 1 26 26' : '0 0 32 32'}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {!mini && <ellipse className={styles.piso} cx="16" cy="29.5" rx="9" ry="1.3" shapeRendering="auto" />}

      <g className={styles.todo}>
        {!mini && (
          <>
            <g className={styles.piernaIzq}><Sprite capa={s.partes.piernaIzq} /></g>
            <g className={styles.piernaDer}><Sprite capa={s.partes.piernaDer} /></g>
          </>
        )}

        <g className={styles.torso}>
          {s.detras && <Sprite capa={s.detras} />}
          {!mini && (
            <>
              <g className={styles.brazoIzq}><Sprite capa={s.partes.brazoIzq} /></g>
              <g className={styles.brazoDer}><Sprite capa={s.partes.brazoDer} /></g>
              <g className={styles.brazoIzqArriba}><Sprite capa={s.partes.brazoIzqArriba} /></g>
              <g className={styles.brazoDerArriba}><Sprite capa={s.partes.brazoDerArriba} /></g>
              <g className={styles.brazoDerSenala}><Sprite capa={s.partes.brazoDerSenala} /></g>
            </>
          )}
          <Sprite capa={s.cuerpo} />

          <g className={styles.ojos}>
            <path className={styles.blanco} d="M12 11h2v1h1v4h-1v1h-2v-1h-1v-4h1zM18 11h2v1h1v4h-1v1h-2v-1h-1v-4h1z" />
            <g className={styles.mirada}>
              <path className={styles.tinta} d="M12 13h2v3h-2zM18 13h2v3h-2z" />
              <path className={styles.blanco} d="M13 13h1v1h-1zM19 13h1v1h-1z" />
            </g>
          </g>
          <path className={`${styles.tinta} ${styles.ojosFeliz}`} d="M11 14h1v-1h2v1h1v1h-1v-1h-2v1h-1zM17 14h1v-1h2v1h1v1h-1v-1h-2v1h-1z" />
          <path className={`${styles.tinta} ${styles.ojosCerrados}`} d="M11 14h4v1h-4zM17 14h4v1h-4z" />
          <path className={`${styles.tinta} ${styles.cejas}`} d="M11 9h2v1h-2zM13 10h2v1h-2zM19 9h2v1h-2zM17 10h2v1h-2z" />

          <path className={styles.cachete} d="M9 17h2v1h-2zM21 17h2v1h-2z" />
          <path className={`${styles.tinta} ${styles.sonrisa}`} d="M13 18h1v1h-1zM14 19h4v1h-4zM18 18h1v1h-1z" />
          <g className={styles.bocaAbierta}>
            <path className={styles.tinta} d="M14 18h4v3h-4z" />
            <path className={styles.lengua} d="M15 20h2v1h-2z" />
          </g>
        </g>
      </g>

      <path className={styles.puntos} d="M10 1h2v2h-2zM15 0h2v2h-2zM20 1h2v2h-2z" />
      <path className={styles.zetas} d="M24 6h3v1l-1 1h1v1h-3v-1l1-1h-1zM28 1h4v1l-2 2h2v1h-4v-1l2-2h-2z" />
      <path className={styles.signo} d="M28 3h3v7h-3zM28 11h3v3h-3z" />
      <g className={styles.fiesta}>
        <path fill="#ffcf3f" d="M2 8h2v2h-2zM29 12h2v2h-2z" />
        <path fill="#ef6a5a" d="M5 2h2v2h-2zM24 1h2v2h-2z" />
        <path fill="#4aa3df" d="M1 17h2v2h-2zM28 3h2v2h-2z" />
      </g>
    </svg>
  );
}
