'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import styles from './MobileNav.module.css';

export default function MobileNav({ links }) {
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    const alTeclear = (e) => {
      if (e.key === 'Escape') setAbierto(false);
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [abierto]);

  return (
    <div className={styles.wrap}>
      <button
        type="button"
        className={styles.hamburguesa}
        onClick={() => setAbierto((v) => !v)}
        aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'}
        aria-expanded={abierto}
      >
        <span className={styles.line} />
        <span className={styles.line} />
        <span className={styles.line} />
      </button>

      {abierto && (
        <>
          <div className={styles.backdrop} onClick={() => setAbierto(false)} aria-hidden="true" />
          <div className={styles.panel} role="dialog" aria-label="Menú">
            <nav className={styles.nav}>
              {links.map((l) => (
                <Link key={l.href} href={l.href} className={styles.link} onClick={() => setAbierto(false)}>
                  {l.label}
                </Link>
              ))}
            </nav>
            <div className={styles.acciones}>
              <Link href="/login" className={styles.ghost} onClick={() => setAbierto(false)}>Ingresar</Link>
              <Link href="/registro" className={styles.primary} onClick={() => setAbierto(false)}>Crear cuenta</Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}