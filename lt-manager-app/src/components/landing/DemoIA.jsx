'use client';

import { useState } from 'react';
import styles from './DemoIA.module.css';

const PREGUNTAS = [
  {
    chip: '¿Cómo viene el mes?',
    respuesta: 'Vas $248.500, un 12% arriba del mes pasado. El 60% entró en efectivo.',
  },
  {
    chip: '¿Quién me debe?',
    respuesta: 'Cuatro clientes, $18.700 en total. El más viejo es Marcos: hace 12 días.',
  },
  {
    chip: '¿Qué repongo?',
    respuesta: 'Shampoo y cera: quedan 2 de cada uno. Te conviene pedir 8 y 8.',
  },
];

// Demo chica y honesta: tres preguntas fijas, sin llamar a la API.
export default function DemoIA() {
  const [i, setI] = useState(0);
  const actual = PREGUNTAS[i];

  return (
    <div className={styles.demo}>
      <div className={styles.head}>
        <span className={styles.orb} aria-hidden="true" />
        <span className={styles.who}>
          <b>Asistente</b>
          <span>En línea · datos de ejemplo</span>
        </span>
      </div>

      <div className={styles.thread} aria-live="polite">
        <p className={styles.user}>{actual.chip}</p>
        <p key={actual.chip} className={styles.bot}>
          {actual.respuesta}
        </p>
      </div>

      <div className={styles.chips} role="group" aria-label="Preguntas de ejemplo">
        {PREGUNTAS.map((p, idx) => (
          <button
            key={p.chip}
            type="button"
            className={`${styles.chip} ${idx === i ? styles.chipOn : ''}`}
            aria-pressed={idx === i}
            onClick={() => setI(idx)}
          >
            {p.chip}
          </button>
        ))}
      </div>
    </div>
  );
}
