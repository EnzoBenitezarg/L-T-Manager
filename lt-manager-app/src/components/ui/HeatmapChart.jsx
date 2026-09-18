'use client';

import { Fragment } from 'react';
import styles from './HeatmapChart.module.css';

// Intensidad de la celda según cantidad relativa al máximo.
function fondo(valor, max) {
  if (!valor || !max) return 'var(--c-surface-2)';
  const pct = Math.max(10, Math.round((valor / max) * 100));
  return `color-mix(in oklab, var(--c-accent) ${pct}%, var(--c-surface-2))`;
}

export default function HeatmapChart({ dias = [], horas = [], grid = [], max = 0 }) {
  if (!dias.length || !horas.length) {
    return <div className={styles.empty}>Sin turnos en el período.</div>;
  }

  return (
    <div className={styles.wrap}>
      <div
        className={styles.grid}
        style={{ gridTemplateColumns: `auto repeat(${horas.length}, minmax(0, 1fr))` }}
      >
        <div className={styles.esquina} aria-hidden="true" />
        {horas.map((h) => (
          <div key={`h-${h}`} className={styles.horaLabel}>{h}</div>
        ))}

        {dias.map((dia, i) => (
          <Fragment key={dia}>
            <div className={styles.diaLabel}>{dia}</div>
            {horas.map((hora, j) => {
              const valor = grid[i]?.[j] || 0;
              return (
                <div
                  key={`${dia}-${hora}`}
                  className={styles.celda}
                  style={{ background: fondo(valor, max) }}
                  title={`${dia} ${hora}:00 · ${valor} turno${valor !== 1 ? 's' : ''}`}
                />
              );
            })}
          </Fragment>
        ))}
      </div>

      <div className={styles.leyenda}>
        <span>Menos</span>
        {[0.15, 0.4, 0.65, 0.9].map((f) => (
          <span
            key={f}
            className={styles.leyendaCuadro}
            style={{ background: `color-mix(in oklab, var(--c-accent) ${f * 100}%, var(--c-surface-2))` }}
          />
        ))}
        <span>Más</span>
      </div>
    </div>
  );
}
