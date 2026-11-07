'use client';

import { useEffect, useRef, useState } from 'react';

// Contador que sube una vez al entrar en pantalla. Usa rAF con una sola
// iteración por frame y corta al terminar: no deja loops vivos.
export default function Counter({ value = 0, duration = 900 }) {
  const ref = useRef(null);
  const [n, setN] = useState(0);
  const [arrancado, setArrancado] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducido || !('IntersectionObserver' in window)) {
      setN(value);
      return undefined;
    }

    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setArrancado(true);
          io.disconnect();
        }
      },
      { threshold: 0.6 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [value]);

  useEffect(() => {
    if (!arrancado) return undefined;
    let raf;
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setN(Math.round(value * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [arrancado, value, duration]);

  return <span ref={ref}>{n}</span>;
}
