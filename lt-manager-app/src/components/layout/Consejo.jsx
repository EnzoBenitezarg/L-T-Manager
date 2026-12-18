'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Icono from '@/components/ui/Icono';
import styles from './Consejo.module.css';

const CLAVE = 'bt-consejos';
// Un aviso corto la primera vez en cada pantalla principal.
const CONSEJOS = {
  '/dashboard': 'Acá aparece lo urgente. Si ahora no podés, tocá "Ahora no".',
  '/turnos': 'Cada turno tiene su botón. Lo que no se ve está en los tres puntos.',
  '/cobros': 'Elegí cómo te pagan y tocá Cobrar. Un cobro se puede deshacer.',
  '/clientes': 'Tocá un nombre para ver su ficha.',
  '/negocio': 'Lo que no usás todos los días está acá, agrupado.',
};

const leidos = () => {
  try { return JSON.parse(localStorage.getItem(CLAVE)) || []; } catch { return []; }
};

export default function Consejo() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const texto = CONSEJOS[pathname];

  useEffect(() => { setVisible(!!texto && !leidos().includes(pathname)); }, [pathname, texto]);

  if (!visible || !texto) return null;
  const entendido = () => {
    localStorage.setItem(CLAVE, JSON.stringify([...leidos(), pathname]));
    setVisible(false);
  };

  return (
    <aside className={styles.consejo}>
      <Icono nombre="info" size={18} />
      <p>{texto}</p>
      <button type="button" onClick={entendido} aria-label="Cerrar aviso"><Icono nombre="x" size={16} /></button>
    </aside>
  );
}
