'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Icono from './Icono';
import { abrirCobro, saldoDelTurno } from '@/lib/cobroRapido';
import { abrirTurno, hacerAccion } from '@/lib/accionesRapidas';
import { armarMenu } from '@/lib/menu';
import { linkWhatsapp } from '@/lib/paginaNegocio';
import { formatearMonto } from '@/lib/formato';
import styles from './CommandPalette.module.css';

const LISTA_ID = 'lt-busqueda-lista';

const VACIO = { porCobrar: null, clientes: [], turnos: [], servicios: [], productos: [] };
const sinTildes = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const dia = (f) => {
  const d = new Date(f);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function Fila({ item, indice, activo, registrarRef, onHover, onSelect }) {
  return (
    <button
      type="button"
      id={item.id}
      role="option"
      aria-selected={activo}
      tabIndex={-1}
      ref={registrarRef}
      className={`${styles.item} ${activo ? styles.itemActivo : ''}`}
      onMouseEnter={onHover}
      onClick={onSelect}
    >
      <span className={styles.itemIcono} aria-hidden="true">
        <Icono nombre={item.icono} size={17} />
      </span>
      <span className={styles.itemTexto}>
        <span className={styles.itemTitulo}>{item.title}</span>
        {item.subtitle && <span className={styles.itemSub}>{item.subtitle}</span>}
      </span>
      {item.meta && <span className={styles.itemMeta}>{item.meta}</span>}
      {item.flecha && (
        <span className={styles.itemMeta} aria-hidden="true">
          <Icono nombre="arrowRight" size={16} />
        </span>
      )}
    </button>
  );
}

export default function CommandPalette({ negocio, miembro }) {
  const menu = useMemo(() => armarMenu(negocio, miembro), [negocio, miembro]);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(VACIO);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const router = useRouter();
  const inputRef = useRef(null);
  const cerrarRef = useRef(null);
  const focoPrevio = useRef(null);
  const filas = useRef([]);

  // Atajo global Ctrl+K / Cmd+K, cierre con Escape y foco encerrado en el panel
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
        return;
      }
      if (!isOpen) return;

      if (e.key === 'Escape') {
        setIsOpen(false);
        return;
      }

      // El foco no debe escaparse al panel de atrás mientras el buscador está abierto.
      if (e.key === 'Tab') {
        const focusables = [inputRef.current, cerrarRef.current].filter(Boolean);
        if (focusables.length === 0) return;
        e.preventDefault();
        const actual = focusables.indexOf(document.activeElement);
        const paso = e.shiftKey ? -1 : 1;
        const siguiente = (actual + paso + focusables.length) % focusables.length;
        focusables[siguiente].focus();
      }
    };

    const handleOpenCustom = () => {
      setIsOpen(true);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('lt-open-search', handleOpenCustom);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('lt-open-search', handleOpenCustom);
    };
  }, [isOpen]);

  // Al abrir: limpiar, enfocar el input y devolver el foco al cerrar
  useEffect(() => {
    if (isOpen) {
      focoPrevio.current = document.activeElement;
      setQuery('');
      setSelectedIndex(0);
      inputRef.current?.focus();
      return;
    }
    if (focoPrevio.current instanceof HTMLElement) {
      focoPrevio.current.focus();
      focoPrevio.current = null;
    }
  }, [isOpen]);

  // Bloquear el scroll del fondo: evita que el panel de atrás scrollee detrás del overlay
  useEffect(() => {
    if (!isOpen) return;
    const previo = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previo;
    };
  }, [isOpen]);

  // Búsqueda con debounce
  useEffect(() => {
    if (!isOpen) return;

    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults(VACIO);
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/busqueda?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = await res.json();
          setResults(data);
          setSelectedIndex(0);
        }
      } catch (err) {
        console.error('Error al buscar:', err);
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query, isOpen]);

  // Lista plana para moverse con el teclado; cada ítem sabe a qué grupo pertenece.
  const flatItems = [];
  const texto = sinTildes(query.trim());
  const hasQuery = texto.length >= 2;
  const sumar = (grupo, id, title, icono, hacer, extra) => flatItems.push({
    grupo, id, title, icono, ...extra, onSelect: () => { setIsOpen(false); hacer(); },
  });
  const coincide = (t) => !hasQuery || sinTildes(t).split(' ').some((p) => p.startsWith(texto)) || sinTildes(t).includes(texto);

  const [principal, ...otros] = hasQuery ? results.clientes || [] : [];
  if (principal) {
    const t = results.porCobrar;
    const puede = (id) => menu.acciones.some((a) => a.id === id);
    const wa = linkWhatsapp(principal.telefono, '');
    if (t && puede('cobrar')) {
      const hora = new Date(t.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
      const esHoy = new Date(t.fecha).toDateString() === new Date().toDateString();
      sumar(principal.nombre, 'cli-cobrar', `Cobrar su turno de ${esHoy ? 'hoy' : new Date(t.fecha).toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric' })} ${hora}`, 'cash',
        () => abrirCobro({ turno: t }), { subtitle: t.servicio?.nombre, meta: formatearMonto(saldoDelTurno(t)) });
    }
    if (puede('turno')) sumar(principal.nombre, 'cli-turno', 'Darle un turno', 'calendar', () => abrirTurno({ cliente: principal }));
    if (wa) sumar(principal.nombre, 'cli-wa', 'Escribirle por WhatsApp', 'whatsapp', () => window.open(wa, '_blank', 'noopener,noreferrer'));
    sumar(principal.nombre, 'cli-ficha', 'Ver su ficha', 'user', () => router.push(`/clientes?ficha=${principal.id}`), { subtitle: principal.telefono || principal.email });
    otros.forEach((c) => sumar('Otros clientes', `cliente-${c.id}`, c.nombre, 'user', () => router.push(`/clientes?ficha=${c.id}`), { subtitle: c.telefono || c.email || 'Sin contacto' }));
  }

  menu.acciones.filter((a) => coincide(a.label)).forEach((a) => sumar('Hacer', `accion-${a.id}`, a.label, a.icono, () => hacerAccion(a, router)));

  if (hasQuery) {
    results.turnos?.forEach((t) => sumar('Turnos', `turno-${t.id}`, `${t.cliente?.nombre || 'Cliente'}: ${t.servicio?.nombre || 'Servicio'}`, 'calendar',
      () => router.push(`/turnos?fecha=${dia(t.fecha)}`),
      { subtitle: new Date(t.fecha).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) }));
    results.servicios?.forEach((s) => sumar('Servicios', `servicio-${s.id}`, s.nombre, 'tag', () => router.push('/servicios'), { subtitle: `${s.duracion} min`, meta: formatearMonto(s.precio) }));
    results.productos?.forEach((p) => sumar('Productos', `prod-${p.id}`, p.nombre, 'package', () => router.push('/productos'), { subtitle: `Quedan ${p.stock}`, meta: formatearMonto(p.precio) }));
  }

  menu.secciones.flatMap((s) => s.pestanias).filter((p) => coincide(p.label))
    .forEach((p) => sumar('Ir a', `nav-${p.key}`, p.label, 'arrowRight', () => router.push(p.href)));

  const grupos = [...new Set(flatItems.map((it) => it.grupo))];

  // Manejo de flechas arriba/abajo, Home/End y Enter
  const handleKeyDownInput = (e) => {
    if (flatItems.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setSelectedIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setSelectedIndex(flatItems.length - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const current = flatItems[selectedIndex];
      if (current) current.onSelect();
    }
  };

  // Mantener visible la fila seleccionada con el teclado
  useEffect(() => {
    if (!isOpen) return;
    filas.current[selectedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, selectedIndex, results, query]);

  if (!isOpen) return null;

  const activoId = flatItems[selectedIndex]?.id;

  const registrarFila = (indice) => (el) => {
    filas.current[indice] = el;
  };

  const grupo = (etiqueta, meta, items) => (
    <div key={etiqueta} className={styles.grupo} role="group" aria-label={etiqueta}>
      <div className={styles.encabezado} role="presentation">
        <span>{etiqueta}</span>
        {meta}
      </div>
      {items.map((item) => (
        <Fila
          key={item.id}
          item={item}
          indice={flatItems.indexOf(item)}
          activo={flatItems.indexOf(item) === selectedIndex}
          registrarRef={registrarFila(flatItems.indexOf(item))}
          onHover={() => setSelectedIndex(flatItems.indexOf(item))}
          onSelect={item.onSelect}
        />
      ))}
    </div>
  );

  return (
    <div className={styles.overlay} onClick={() => setIsOpen(false)}>
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-label="Buscador del panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.campo}>
          <span className={styles.campoIcono} aria-hidden="true">
            <Icono nombre="search" size={19} />
          </span>
          <input
            ref={inputRef}
            type="text"
            className={styles.input}
            placeholder="Escribí un cliente, un servicio o qué querés hacer"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDownInput}
            role="combobox"
            aria-label="Buscar en el panel"
            aria-expanded="true"
            aria-controls={LISTA_ID}
            aria-activedescendant={activoId}
            aria-autocomplete="list"
          />
          <span className={styles.kbd} aria-hidden="true">ESC</span>
          <button
            type="button"
            ref={cerrarRef}
            className={styles.cerrar}
            onClick={() => setIsOpen(false)}
            aria-label="Cerrar búsqueda"
          >
            <Icono nombre="x" size={18} />
          </button>
        </div>

        <div className={styles.lista} id={LISTA_ID} role="listbox" aria-label="Resultados">
          {loading ? (
            <div className={styles.estado} role="status">
              <span className={styles.estadoTexto}>Buscando…</span>
            </div>
          ) : flatItems.length === 0 ? (
            <div className={styles.estado}>
              <span className={styles.estadoIcono} aria-hidden="true">
                <Icono nombre="search" size={22} />
              </span>
              <span className={styles.estadoTitulo}>Sin resultados para “{query}”</span>
              <span className={styles.estadoTexto}>
                Probá con el nombre del cliente, el servicio o el teléfono.
              </span>
            </div>
          ) : (
            grupos.map((g) => grupo(g, null, flatItems.filter((it) => it.grupo === g)))
          )}
        </div>

        <div className={styles.pie}>
          <div className={styles.atajo}>
            <span className={styles.kbd}>↑</span>
            <span className={styles.kbd}>↓</span>
            <span>para moverte</span>
          </div>
          <div className={styles.atajo}>
            <span className={styles.kbd}>ENTER</span>
            <span>para abrir</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Disparador para abrir CommandPalette desde cualquier componente cliente
 */
export function openCommandPalette() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('lt-open-search'));
  }
}
