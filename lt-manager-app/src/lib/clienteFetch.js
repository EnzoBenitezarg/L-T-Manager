// Helper cliente de fetch para LT Manager.
// Estandariza el patrón que se repite en cada página: cargando → error de
// conexión → estado vacío → recargar tras una mutación (revalidación).
//
//   const { datos, cargando, error, recargar } = useFetchJson('/api/turnos');
//   if (cargando) return <Skeleton />;
//   if (error) return <PanelError error={error} onReintentar={recargar} />;
//   if (vacio) return <PanelVacio />;   // datos viene como [] o null
//   ... tras una mutación: recargar();
//
// Reglas consistentes con ROADMAP A5 ("Cargando... infinitos"):
//   1. Siempre hay un límite de espera (timeout) para no dejar el spinner
//      girando para siempre si el server no responde.
//   2. Error de red y error de negocio (HTTP) se distinguen.
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

async function leerJson(r) {
  try { return await r.json(); } catch { return null; }
}

export function useFetchJson(url) {
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [vacio, setVacio] = useState(false);
  const activoRef = useRef(true);
  const serieRef = useRef(0);

  const cargar = useCallback(async () => {
    if (!url) { setCargando(false); setVacio(true); return; }
    const miSerie = ++serieRef.current;
    setCargando(true); setError(''); setVacio(false);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const r = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
      clearTimeout(timer);
      if (!activoRef.current || miSerie !== serieRef.current) return;
      const j = await leerJson(r);
      if (!activoRef.current || miSerie !== serieRef.current) return;
      if (!r.ok) { setError(j?.error || 'No se pudo cargar'); setCargando(false); return; }
      setDatos(j); setVacio(Array.isArray(j) && j.length === 0); setCargando(false);
    } catch {
      clearTimeout(timer);
      if (activoRef.current && miSerie === serieRef.current) { setError('Error de conexión'); setCargando(false); }
    }
  }, [url]);

  useEffect(() => {
    activoRef.current = true; serieRef.current += 1;
    cargar();
    return () => { activoRef.current = false; serieRef.current += 1; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  const recargar = useCallback(() => cargar(), [cargar]);
  return { datos, cargando, error, vacio, recargar };
}

// POST/PUT/PATCH/DELETE con manejo de error de red vs. negocio.
export async function lanzarFetch(ruta, opciones = {}) {
  try {
    const r = await fetch(ruta, { headers: { 'Content-Type': 'application/json' }, cache: 'no-store', ...opciones });
    const j = await leerJson(r);
    if (!r.ok) return { ok: false, status: r.status, error: j?.error || 'No se pudo completar' };
    return { ok: true, status: r.status, datos: j };
  } catch { return { ok: false, status: 0, error: 'Error de conexión' }; }
}
