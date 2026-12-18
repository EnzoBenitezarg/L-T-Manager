'use client';

/**
 * Sistema de Toasts — B&T Manager
 *
 * DOS formas de uso:
 *
 * 1. Hook (retrocompatibilidad con código existente):
 *    const { mostrar } = useToast()
 *    mostrar('Turno creado', 'exito')   // 'exito' | 'info' | 'error' | 'advertencia'
 *
 * 2. API imperativa (la nueva forma, desde cualquier cliente):
 *    import { toast } from '@/components/ui/Toast'
 *    toast.success('Cobro registrado')
 *    toast.error('Error al guardar')
 *    toast.info('Recordatorio enviado')
 *    toast.warning('Stock bajo')
 *    toast.success('Listo', { duration: 2000 })
 *    toast.success('Turno cancelado', { accion: { label: 'Deshacer', onClick } })  // queda 8 s
 *
 * Wrappear la app con <ToastProvider> en layout.js (ya está).
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import styles from './Toast.module.css';

// ─── Contexto interno ────────────────────────────────────────────
const ToastCtx = createContext({ mostrar() {}, _add() {} });
export const useToast = () => useContext(ToastCtx);

// ─── Referencia global para la API imperativa ────────────────────
let _addGlobal = null;

// ─── Íconos inline (sin deps externas, mismo estilo que Icono.jsx) ──
function IconCheck() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
function IconX() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}
function IconInfo() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-5M12 8h.01" />
    </svg>
  );
}
function IconAlert() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  );
}

const ICONOS = {
  exito:       <IconCheck />,
  error:       <IconX />,
  info:        <IconInfo />,
  advertencia: <IconAlert />,
};

const LABELS_ARIA = {
  exito:       'Éxito',
  error:       'Error',
  info:        'Información',
  advertencia: 'Advertencia',
};

// ─── Toast individual ─────────────────────────────────────────────
function ToastItem({ id, mensaje, variante = 'info', duration = 3500, accion, onRemove }) {
  const [saliendo, setSaliendo] = useState(false);
  const timeoutRef = useRef(null);

  const dismiss = useCallback(() => {
    if (saliendo) return;
    setSaliendo(true);
    // Esperar a que termine la animación de salida antes de limpiar
    setTimeout(() => onRemove(id), 260);
  }, [saliendo, id, onRemove]);

  useEffect(() => {
    timeoutRef.current = setTimeout(dismiss, duration);
    return () => clearTimeout(timeoutRef.current);
  }, [dismiss, duration]);

  const varianteCss = styles[variante] ?? styles.info;
  const ariaPoliteness = variante === 'error' ? 'assertive' : 'polite';

  return (
    <div
      className={`${styles.toast} ${varianteCss} ${saliendo ? styles.saliendo : ''}`}
      role="status"
      aria-live={ariaPoliteness}
      aria-label={LABELS_ARIA[variante] ?? 'Notificación'}
    >
      {/* Ícono semántico */}
      <span className={styles.icono} aria-hidden="true">
        {ICONOS[variante] ?? ICONOS.info}
      </span>

      {/* Mensaje */}
      <span className={styles.mensaje}>{mensaje}</span>

      {accion && (
        <button type="button" className={styles.accion} onClick={() => { dismiss(); accion.onClick(); }}>
          {accion.label}
        </button>
      )}

      {/* Botón cerrar */}
      <button
        className={styles.cerrar}
        onClick={dismiss}
        aria-label="Cerrar notificación"
        type="button"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
          aria-hidden="true">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>

      {/* Barra de progreso */}
      <span
        className={styles.progreso}
        style={{ animationDuration: `${duration}ms` }}
        aria-hidden="true"
      />
    </div>
  );
}

// ─── Provider ─────────────────────────────────────────────────────
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const counterRef = useRef(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const add = useCallback((mensaje, variante = 'info', opts = {}) => {
    const id = `toast-${Date.now()}-${++counterRef.current}`;
    setToasts((prev) => {
      // Máximo 3 toasts visibles — si hay más, quitar el más viejo
      const base = prev.length >= 3 ? prev.slice(1) : prev;
      return [...base, { id, mensaje, variante, accion: opts.accion, duration: opts.duration ?? (opts.accion ? 8000 : 3500) }];
    });
  }, []);

  // Retrocompatibilidad: mostrar(msg, variante)
  // variante antigua: 'exito' → mapeamos a la nueva
  const mostrar = useCallback((mensaje, variante = 'info') => {
    add(mensaje, variante);
  }, [add]);

  const remove = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Exponer la función add globalmente para la API imperativa
  useEffect(() => {
    _addGlobal = add;
    return () => { _addGlobal = null; };
  }, [add]);

  return (
    <ToastCtx.Provider value={{ mostrar, _add: add }}>
      {children}
      {mounted && createPortal(
        <div className={styles.contenedor} aria-label="Notificaciones" role="region">
          {toasts.map((t) => (
            <ToastItem
              key={t.id}
              id={t.id}
              mensaje={t.mensaje}
              variante={t.variante}
              duration={t.duration}
              accion={t.accion}
              onRemove={remove}
            />
          ))}
        </div>,
        document.body
      )}
    </ToastCtx.Provider>
  );
}

// ─── API imperativa (importar desde cualquier Client Component) ────
export const toast = {
  success: (msg, opts)  => _addGlobal?.(msg, 'exito',       opts),
  error:   (msg, opts)  => _addGlobal?.(msg, 'error',       opts),
  info:    (msg, opts)  => _addGlobal?.(msg, 'info',        opts),
  warning: (msg, opts)  => _addGlobal?.(msg, 'advertencia', opts),
  // Alias en español para consistencia interna
  exito:       (msg, opts) => _addGlobal?.(msg, 'exito',       opts),
  advertencia: (msg, opts) => _addGlobal?.(msg, 'advertencia', opts),
};
