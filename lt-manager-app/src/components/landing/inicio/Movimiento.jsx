'use client';

import { useEffect } from 'react';

// Scroll suave con Lenis, solo en compus con mouse o trackpad y sin
// "movimiento reducido". En el celular queda el scroll nativo (ya es suave y
// no se le agrega trabajo al procesador). Lenis se baja aparte, después de pintar.
export default function Movimiento() {
  useEffect(() => {
    const fino = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fino || reducido) return undefined;

    let lenis = null;
    let cuadro = 0;
    let vivo = true;
    import('lenis').then(({ default: Lenis }) => {
      if (!vivo) return;
      lenis = new Lenis({ duration: 1.1, anchors: { offset: -72 } });
      const paso = (t) => {
        lenis.raf(t);
        cuadro = requestAnimationFrame(paso);
      };
      cuadro = requestAnimationFrame(paso);
    });
    return () => {
      vivo = false;
      cancelAnimationFrame(cuadro);
      lenis?.destroy();
    };
  }, []);

  return null;
}
