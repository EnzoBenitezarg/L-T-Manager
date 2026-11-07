'use client';

import { useEffect, useState } from 'react';
import styles from './toggleTema.module.css';

export default function ToggleTema() {
  const [tema, setTema] = useState('claro');

  useEffect(() => {
    setTema(document.documentElement.dataset.landing === 'oscuro' ? 'oscuro' : 'claro');
  }, []);

  function aplicar(nuevo) {
    document.documentElement.dataset.landing = nuevo;
    try {
      localStorage.setItem('bt-landing-tema', nuevo);
    } catch {
      /* sin almacenamiento: el cambio vale para esta sesión */
    }
    setTema(nuevo);
  }

  return (
    <div className={styles.grupo} role="group" aria-label="Tema de la página">
      <button
        type="button"
        className={styles.opcion}
        aria-pressed={tema === 'claro'}
        onClick={() => aplicar('claro')}
      >
        Claro
      </button>
      <button
        type="button"
        className={styles.opcion}
        aria-pressed={tema === 'oscuro'}
        onClick={() => aplicar('oscuro')}
      >
        Oscuro
      </button>
    </div>
  );
}
