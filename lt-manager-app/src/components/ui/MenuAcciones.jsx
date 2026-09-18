'use client';

import { useEffect, useRef, useState } from 'react';
import Icono from './Icono';
import styles from './MenuAcciones.module.css';

/**
 * MenuAcciones — menú de desborde "⋯" reutilizable.
 *
 * Uso:
 *   <MenuAcciones
 *     label="Acciones de Juan"
 *     items={[
 *       { id: 'editar', label: 'Editar', icono: 'edit', onClick: fn },
 *       { id: 'borrar', label: 'Eliminar', icono: 'trash', tono: 'danger', onClick: fn },
 *     ]}
 *   />
 *
 * - `tono: 'danger'` pinta el item en rojo.
 * - `disabled: true` u `oculto: true` lo sacan de circulación.
 * - Teclado: Escape cierra y devuelve el foco, flechas/Home/End navegan.
 */
export default function MenuAcciones({ items = [], label = 'Más acciones', className = '' }) {
  const [abierto, setAbierto] = useState(false);
  const [idx, setIdx] = useState(0);
  const wrapRef = useRef(null);
  const btnRef = useRef(null);
  const itemRefs = useRef([]);

  const disponibles = items.filter((it) => it && !it.disabled && !it.oculto);

  useEffect(() => {
    if (!abierto) return;
    const onPointerDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setAbierto(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    setIdx(0);
    const t = setTimeout(() => itemRefs.current[0]?.focus(), 0);
    return () => clearTimeout(t);
  }, [abierto]);

  if (disponibles.length === 0) return null;

  const cerrar = (devolverFoco = true) => {
    setAbierto(false);
    if (devolverFoco) btnRef.current?.focus();
  };

  const mover = (destino) => {
    const n = disponibles.length;
    const i = ((destino % n) + n) % n;
    setIdx(i);
    itemRefs.current[i]?.focus();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      cerrar();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      mover(idx + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      mover(idx - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      mover(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      mover(disponibles.length - 1);
    } else if (e.key === 'Tab') {
      setAbierto(false);
    }
  };

  return (
    <div className={`${styles.wrap} ${className}`} ref={wrapRef} onKeyDown={onKeyDown}>
      <button
        ref={btnRef}
        type="button"
        className={styles.trigger}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-label={label}
        title={label}
        onClick={() => setAbierto((v) => !v)}
      >
        <Icono nombre="dots" size={18} />
      </button>

      {abierto && (
        <div className={styles.panel} role="menu" aria-label={label}>
          {disponibles.map((it, i) => (
            <button
              key={it.id || it.label}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              type="button"
              role="menuitem"
              tabIndex={i === idx ? 0 : -1}
              className={`${styles.item} ${it.tono === 'danger' ? styles.itemDanger : ''}`}
              onMouseEnter={() => setIdx(i)}
              onClick={() => {
                cerrar(false);
                it.onClick?.();
              }}
            >
              {it.icono && <Icono nombre={it.icono} size={16} />}
              <span className={styles.itemLabel}>{it.label}</span>
              {it.detalle && <span className={styles.itemDetalle}>{it.detalle}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
