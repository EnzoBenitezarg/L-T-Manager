'use client';

import { useEffect, useState } from 'react';
import styles from './ThemeSwitch.module.css';

// Claro por defecto. El tema vive en el atributo data-landing-theme del <html>,
// con clave propia para no mezclarse con el tema del panel.
const CLAVE = 'bt-tema-landing';

export default function ThemeSwitch() {
  const [oscuro, setOscuro] = useState(false);

  useEffect(() => {
    const actual = document.documentElement.getAttribute('data-landing-theme');
    setOscuro(actual === 'dark');
  }, []);

  const alternar = () => {
    const siguiente = !oscuro;
    setOscuro(siguiente);
    if (siguiente) document.documentElement.setAttribute('data-landing-theme', 'dark');
    else document.documentElement.removeAttribute('data-landing-theme');
    try {
      localStorage.setItem(CLAVE, siguiente ? 'dark' : 'light');
    } catch {
      /* modo privado: el tema no persiste, pero funciona igual */
    }
  };

  return (
    <button
      type="button"
      className={styles.switch}
      onClick={alternar}
      aria-label={oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      aria-pressed={oscuro}
      title={oscuro ? 'Modo claro' : 'Modo oscuro'}
    >
      {oscuro ? (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
        </svg>
      )}
    </button>
  );
}
