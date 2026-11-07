'use client';

import styles from './bichito.module.css';

// Bichito genérico: cuerpo, dos ojos, boca, dos brazos con manos y dos pies.
// Las partes están separadas para animarlas por estado desde el CSS.
export default function Bichito({ estado = 'reposo' }) {
  return (
    <svg
      className={styles.bicho}
      data-estado={estado}
      viewBox="0 0 96 96"
      aria-hidden="true"
      focusable="false"
    >
      <g className={styles.piernas}>
        <rect className={styles.pierna} x="38" y="64" width="9" height="17" rx="4.5" />
        <rect className={styles.pierna} x="49" y="64" width="9" height="17" rx="4.5" />
        <ellipse className={styles.pie} cx="42" cy="83" rx="7" ry="4" />
        <ellipse className={styles.pie} cx="54" cy="83" rx="7" ry="4" />
      </g>

      <g className={styles.brazos}>
        <g className={styles.brazoIzq}>
          <rect x="16" y="33" width="9" height="19" rx="4.5" />
          <circle className={styles.mano} cx="20" cy="55" r="6.5" />
        </g>
        <g className={styles.brazoDer}>
          <rect x="71" y="33" width="9" height="19" rx="4.5" />
          <circle className={styles.mano} cx="76" cy="55" r="6.5" />
        </g>
      </g>

      <rect className={styles.cuerpo} x="24" y="19" width="48" height="48" rx="18" />

      <g className={styles.ojos}>
        <circle className={styles.blanco} cx="40" cy="39" r="6.5" />
        <circle className={styles.blanco} cx="56" cy="39" r="6.5" />
        <circle className={styles.pupila} cx="40.5" cy="40" r="3" />
        <circle className={styles.pupila} cx="56.5" cy="40" r="3" />
      </g>

      <g className={styles.ojosFeliz}>
        <path d="M34 41q6-7 12 0" />
        <path d="M50 41q6-7 12 0" />
      </g>

      <g className={styles.cejas}>
        <path d="M34 29l10 3" />
        <path d="M62 29l-10 3" />
      </g>

      <path className={styles.boca} d="M42 52q6 5 12 0" />

      <g className={styles.puntos}>
        <circle cx="34" cy="12" r="2.4" />
        <circle cx="48" cy="10" r="2.4" />
        <circle cx="62" cy="12" r="2.4" />
      </g>

      <g className={styles.suenio}>
        <text x="74" y="20">z</text>
        <text x="82" y="12">z</text>
      </g>
    </svg>
  );
}
