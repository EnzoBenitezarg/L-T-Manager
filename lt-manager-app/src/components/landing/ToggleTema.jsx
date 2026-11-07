'use client';

import { useEffect, useState } from 'react';
import styles from './toggleTema.module.css';

export default function ToggleTema() {
  const [tema, setTema] = useState('claro');

  useEffect(() => {
    const actual = document.documentElement.dataset.landing || 'claro';
    setTema(actual);
  }, []);

  function alternar() {
    const nuevo = tema === 'claro' ? 'oscuro' : 'claro';
    document.documentElement.dataset.landing = nuevo;
    try {
      localStorage.setItem('bt-landing-tema', nuevo);
    } catch {
      /* sin almacenamiento: queda el cambio en la sesión */
    }
    setTema(nuevo);
  }

  const esOscuro = tema === 'oscuro';

  return (
    <button
      type="button"
      className={styles.boton}
      onClick={alternar}
      aria-pressed={esOscuro}
      aria-label={esOscuro ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
      title={esOscuro ? 'Tema claro' : 'Tema oscuro'}
    >
      <span aria-hidden="true">{esOscuro ? 'Claro' : 'Oscuro'}</span>
    </button>
  );
}
