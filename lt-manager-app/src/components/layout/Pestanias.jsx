'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { armarMenu, enPantalla, seccionActiva } from '@/lib/menu';
import styles from './Pestanias.module.css';

// Las pantallas hermanas de una sección: Cobros, Ventas y Gastos, por ejemplo.
export default function Pestanias({ negocio, miembro }) {
  const pathname = usePathname();
  const { secciones } = useMemo(() => armarMenu(negocio, miembro), [negocio, miembro]);
  const seccion = seccionActiva(secciones, pathname);
  if (!seccion || seccion.pestanias.length < 2) return null;

  return (
    <nav className={styles.pestanias} aria-label={seccion.label}>
      {seccion.pestanias.map((p) => {
        const activa = enPantalla(pathname, p.href);
        return (
          <Link key={p.key} href={p.href} className={styles.pestania} aria-current={activa ? 'page' : undefined}>
            {p.label}
          </Link>
        );
      })}
    </nav>
  );
}
