'use client';

import { createContext, useContext, useMemo } from 'react';
import { armarMenu } from '@/lib/menu';

const PanelCtx = createContext([]);

// Qué atajos tiene esta persona en este local: las pantallas lo usan para no
// mostrar botones que después le van a decir que no.
export function PanelProvider({ negocio, miembro, children }) {
  const acciones = useMemo(() => armarMenu(negocio, miembro).acciones.map((a) => a.id), [negocio, miembro]);
  return <PanelCtx.Provider value={acciones}>{children}</PanelCtx.Provider>;
}

export function usePuede() {
  const acciones = useContext(PanelCtx);
  return (id) => acciones.includes(id);
}
