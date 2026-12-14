'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { DIAS_TRIAL } from '@/lib/planes';
import { SECCIONES, REGISTRO_NEGOCIO } from './enlaces';
import s from '@/app/inicio.module.css';

// Menú del celular. La nav de escritorio se oculta a 960px y esto la reemplaza.
// Sin JS, los mismos enlaces están en el pie.
export default function Menu({ destino }) {
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    if (!abierto) return undefined;
    const alTeclear = (e) => {
      if (e.key === 'Escape') setAbierto(false);
    };
    document.addEventListener('keydown', alTeclear);
    const previo = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', alTeclear);
      document.body.style.overflow = previo;
    };
  }, [abierto]);

  const cerrar = () => setAbierto(false);

  return (
    <>
      <button
        type="button"
        className={`${s.menuBoton} ${abierto ? s.menuAbierto : ''}`}
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-controls="menu-mobile"
        aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'}
      >
        <span className={s.menuLineas} aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>

      {abierto && (
        <>
          <button type="button" className={s.menuFondo} aria-label="Cerrar menú" onClick={cerrar} />
          <div className={s.menuPanel} id="menu-mobile">
            {SECCIONES.map((l) => (
              <a key={l.href} href={l.href} onClick={cerrar}>
                {l.texto}
              </a>
            ))}
            {!destino && (
              <Link href="/login" onClick={cerrar}>
                Ingresar
              </Link>
            )}
            <Link href={destino || REGISTRO_NEGOCIO} className={s.boton} onClick={cerrar}>
              {destino ? 'Ir a mi panel' : `Probar ${DIAS_TRIAL} días gratis`}
            </Link>
          </div>
        </>
      )}
    </>
  );
}
