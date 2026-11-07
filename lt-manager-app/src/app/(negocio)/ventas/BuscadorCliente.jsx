'use client';

import { useEffect, useRef, useState } from 'react';
import Icono from '@/components/ui/Icono';
import styles from './BuscadorCliente.module.css';

function etiquetaCliente(c) {
  return c.telefono ? `${c.nombre} · ${c.telefono}` : c.nombre;
}

export default function BuscadorCliente({
  clientes = [],
  seleccionado = null,
  onSeleccionar,
  disabled,
  etiquetaLabel = 'Cliente',
  placeholder = 'Buscar por nombre o teléfono',
  onFocus,
  idBase = 'cliente',
}) {
  const [texto, setTexto] = useState(seleccionado ? etiquetaCliente(seleccionado) : '');
  const [abierto, setAbierto] = useState(false);
  const wrapRef = useRef(null);
  const inputId = `${idBase}-input`;
  const listaId = `${idBase}-lista`;

  useEffect(() => {
    setTexto(seleccionado ? etiquetaCliente(seleccionado) : '');
  }, [seleccionado]);

  useEffect(() => {
    const cerrar = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setAbierto(false);
    };
    document.addEventListener('mousedown', cerrar);
    return () => document.removeEventListener('mousedown', cerrar);
  }, []);

  const q = texto.trim().toLowerCase();
  const filtrados = clientes
    .filter(
      (c) =>
        !q ||
        c.nombre.toLowerCase().includes(q) ||
        (c.telefono || '').toLowerCase().includes(q)
    )
    .slice(0, 8);

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <label className={styles.label} htmlFor={inputId}>
        {etiquetaLabel}
        {seleccionado?.esMayorista && <span className={styles.mayorista}>Mayorista</span>}
      </label>
      <div className={styles.control}>
        <span className={styles.icono}>
          <Icono nombre="search" size={15} />
        </span>
        <input
          id={inputId}
          className={styles.input}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setAbierto(true);
          }}
          onFocus={(e) => {
            setAbierto(true);
            if (onFocus) onFocus(e);
          }}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={abierto}
          aria-controls={listaId}
          aria-autocomplete="list"
          autoComplete="off"
          disabled={disabled}
        />
        {seleccionado && (
          <button
            type="button"
            className={styles.limpiar}
            onClick={() => onSeleccionar(null)}
            aria-label="Quitar cliente elegido"
            disabled={disabled}
          >
            <Icono nombre="x" size={14} />
          </button>
        )}
      </div>
      {abierto && (
        <ul id={listaId} className={styles.lista} role="listbox">
          {clientes.length === 0 && (
            <li className={styles.vacio}>Todavía no hay clientes cargados.</li>
          )}
          {clientes.length > 0 && filtrados.length === 0 && (
            <li className={styles.vacio}>Sin resultados para “{texto.trim()}”.</li>
          )}
          {filtrados.map((c) => (
            <li key={c.id} role="option" aria-selected={seleccionado?.id === c.id}>
              <button
                type="button"
                className={styles.opcion}
                onClick={() => {
                  onSeleccionar(c);
                  setTexto(etiquetaCliente(c));
                  setAbierto(false);
                }}
              >
                <span className={styles.opcionTexto}>
                  <span className={styles.opcionNombre}>{c.nombre}</span>
                  {c.telefono && <span className={styles.opcionTel}>{c.telefono}</span>}
                </span>
                {c.esMayorista && <span className={styles.badge}>Mayorista</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}