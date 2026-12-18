'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { armarMenu, enPantalla, seccionActiva } from '@/lib/menu';
import Icono from '@/components/ui/Icono';
import CajaHoy from '@/components/negocio/caja/CajaHoy';
import styles from './Pestanias.module.css';

// Las pantallas hermanas de una sección: Clientes y Mensajes, por ejemplo.
export default function Pestanias({ negocio, miembro }) {
  const pathname = usePathname();
  const ver = useSearchParams().get('ver');
  const { secciones } = useMemo(() => armarMenu(negocio, miembro), [negocio, miembro]);
  const seccion = seccionActiva(secciones, pathname);
  if (!seccion) return null;
  // Las pantallas de Negocio cuelgan de su portada: en lugar de pestañas, el camino de vuelta.
  if (seccion.id === 'negocio') {
    if (pathname === '/negocio') return null;
    return (
      <Link href="/negocio" className={styles.volver}>
        <Icono nombre="arrowLeft" size={18} /> Negocio
      </Link>
    );
  }
  const pestanias = seccion.vistas || seccion.pestanias;
  const actual = ver ? `${pathname}?ver=${ver}` : pathname;
  const esActiva = (p) => (seccion.vistas ? p.href === actual : enPantalla(pathname, p.href));

  return (
    <>
    {seccion.id === 'caja' && <CajaHoy puedeCerrar={miembro?.rol !== 'EMPLEADO'} />}
    {pestanias.length > 1 && <nav className={styles.pestanias} aria-label={seccion.label}>
      {pestanias.map((p) => {
        const activa = esActiva(p);
        return (
          <Link key={p.key} href={p.href} className={styles.pestania} aria-current={activa ? 'page' : undefined}>
            {p.label}
          </Link>
        );
      })}
    </nav>}
    </>
  );
}
