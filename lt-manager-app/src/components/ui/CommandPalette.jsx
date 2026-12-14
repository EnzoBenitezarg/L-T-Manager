'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Icono from './Icono';
import { abrirCobro } from '@/lib/cobroRapido';
import styles from './CommandPalette.module.css';

const LISTA_ID = 'lt-busqueda-lista';

const SECCIONES_RAPIDAS = [
  { id: 'accion-cobrar', title: 'Cobrar un turno', subtitle: 'Se abre el cobro sin cambiar de pantalla', cobrar: true, icono: 'cash' },
  { id: 'nav-turnos', title: 'Turnos y Agenda', subtitle: 'Ver calendario y citas', path: '/turnos', icono: 'calendarRange' },
  { id: 'nav-clientes', title: 'Clientes', subtitle: 'Directorio y fichas de clientes', path: '/clientes', icono: 'users' },
  { id: 'nav-cobros', title: 'Cobros y Caja', subtitle: 'Por cobrar, fiado y lo cobrado', path: '/cobros', icono: 'cash' },
  { id: 'nav-servicios', title: 'Servicios', subtitle: 'Lista de servicios y precios', path: '/servicios', icono: 'tag' },
  { id: 'nav-productos', title: 'Productos / Stock', subtitle: 'Inventario y productos', path: '/productos', icono: 'package' },
  { id: 'nav-config', title: 'Configuración', subtitle: 'Ajustes del negocio y apariencia', path: '/configuracion', icono: 'settings' },
];

const CATEGORIAS = ['Clientes', 'Turnos', 'Servicios', 'Productos'];

const ICONO_CATEGORIA = {
  Clientes: 'users',
  Turnos: 'calendar',
  Servicios: 'tag',
  Productos: 'package',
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

export default function CommandPalette() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState({ clientes: [], turnos: [], servicios: [], productos: [] });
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
      setResults({ clientes: [], turnos: [], servicios: [], productos: [] });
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

  // Construir lista plana de ítems para navegación por teclado
  const flatItems = [];
  const hasQuery = query.trim().length >= 2;

  if (!hasQuery) {
    SECCIONES_RAPIDAS.forEach((item) => {
      flatItems.push({
        ...item,
        flecha: true,
        onSelect: () => {
          setIsOpen(false);
          if (item.cobrar) abrirCobro();
          else router.push(item.path);
        },
      });
    });
  } else {
    results.clientes?.forEach((c) => {
      flatItems.push({
        id: `cliente-${c.id}`,
        title: c.nombre,
        subtitle: c.telefono || c.email || 'Sin contacto',
        meta: c.dni ? `DNI: ${c.dni}` : '',
        icono: ICONO_CATEGORIA.Clientes,
        onSelect: () => {
          router.push(`/clientes?buscar=${encodeURIComponent(c.nombre)}`);
          setIsOpen(false);
        },
      });
    });

    results.turnos?.forEach((t) => {
      const fechaFmt = new Date(t.fecha).toLocaleDateString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
      flatItems.push({
        id: `turno-${t.id}`,
        title: `${t.cliente?.nombre || 'Cliente'}: ${t.servicio?.nombre || 'Servicio'}`,
        subtitle: `${fechaFmt} hs`,
        meta: t.estado,
        icono: ICONO_CATEGORIA.Turnos,
        onSelect: () => {
          router.push(`/turnos?id=${t.id}`);
          setIsOpen(false);
        },
      });
    });

    results.servicios?.forEach((s) => {
      flatItems.push({
        id: `servicio-${s.id}`,
        title: s.nombre,
        subtitle: `${s.duracion} min`,
        meta: `$${s.precio}`,
        icono: ICONO_CATEGORIA.Servicios,
        onSelect: () => {
          router.push('/servicios');
          setIsOpen(false);
        },
      });
    });

    results.productos?.forEach((p) => {
      flatItems.push({
        id: `prod-${p.id}`,
        title: p.nombre,
        subtitle: `Stock: ${p.stock}`,
        meta: `$${p.precio}`,
        icono: ICONO_CATEGORIA.Productos,
        onSelect: () => {
          router.push('/productos');
          setIsOpen(false);
        },
      });
    });
  }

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
            placeholder="Buscar clientes, turnos, servicios o ir a una sección"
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
          ) : !hasQuery ? (
            grupo('Accesos directos', null, flatItems)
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
            CATEGORIAS.map((cat) => {
              const itemsDeCat = flatItems.filter((it) => it.icono === ICONO_CATEGORIA[cat]);
              if (itemsDeCat.length === 0) return null;
              return grupo(
                cat,
                <span className={styles.conteo}>{itemsDeCat.length}</span>,
                itemsDeCat
              );
            })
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
