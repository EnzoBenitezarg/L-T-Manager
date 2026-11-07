'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './Reveal.module.css';

// Aparición al entrar en pantalla. Solo anima opacity y transform (dos
// propiedades que el compositor resuelve en GPU): nada de blur, filtros ni
// animaciones infinitas, para que ande igual en una PC vieja.
export default function Reveal({ children, delay = 0, className = '', as: Tag = 'div' }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducido || !('IntersectionObserver' in window)) {
      setVisible(true);
      return undefined;
    }

    const io = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (e.isIntersecting) {
            setVisible(true);
            io.disconnect();
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }
    );

    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      className={`${styles.reveal} ${visible ? styles.visible : ''} ${className}`}
      style={{ '--d': `${delay}s` }}
    >
      {children}
    </Tag>
  );
}
