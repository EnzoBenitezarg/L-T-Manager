'use client';

// Banner de prueba gratis (N6): avisa cuántos días quedan de trial y
// lleva a /plan. No renderiza nada si no hay trial vigente.

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Icono from '@/components/ui/Icono';
import styles from './BannerTrial.module.css';

export default function BannerTrial() {
  const [dias, setDias] = useState(null);

  useEffect(() => {
    fetch('/api/auth/plan')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.trial && typeof d.diasTrial === 'number' && d.diasTrial > 0) setDias(d.diasTrial);
      })
      .catch(() => {});
  }, []);

  if (dias === null) return null;

  return (
    <div className={styles.banner} role="status">
      <Icono nombre="clock" size={16} />
      <span className={styles.texto}>
        Tu prueba gratis termina en <strong>{dias} día{dias !== 1 ? 's' : ''}</strong>
      </span>
      <Link href="/plan" className={styles.cta}>
        Elegí tu plan
      </Link>
    </div>
  );
}
