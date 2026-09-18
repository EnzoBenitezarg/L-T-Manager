'use client';

import { useEffect, useRef } from 'react';
import Modal from './Modal';
import Button from './Button';
import styles from './ConfirmDialog.module.css';

/**
 * ConfirmDialog — Modal de confirmación para acciones destructivas o importantes.
 *
 * Convenciones:
 * - Modal sm (360px)
 * - autoFocus en "Cancelar" para evitar borrado accidental con Enter
 * - Compatible con async onConfirm (muestra loading)
 */
export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  nombreEntidad,
  description,
  confirmLabel = 'Eliminar',
  cancelLabel = 'Cancelar',
  variant = 'danger', // 'danger' | 'warning' | 'primary'
  loading = false,
}) {
  const cancelBtnRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      // Auto-focus en cancelar para evitar confirmaciones accidentales
      const timer = setTimeout(() => {
        cancelBtnRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const displayTitle = title || (nombreEntidad ? `¿Eliminar ${nombreEntidad}?` : '¿Confirmar acción?');

  const getIconClass = () => {
    if (variant === 'warning') return styles.iconoWarning;
    if (variant === 'primary') return styles.iconoPrimary;
    return styles.iconoDanger;
  };

  return (
    <Modal title={displayTitle} onClose={loading ? undefined : onClose} size="sm">
      <div className={styles.dialogContent}>
        <div style={{ display: 'flex', gap: 'var(--sp-3)', alignItems: 'flex-start' }}>
          <div className={`${styles.iconoWrap} ${getIconClass()}`} aria-hidden="true">
            {variant === 'danger' ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 6h18m-2 0v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6m3 0V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6M14 11v6"/>
              </svg>
            ) : variant === 'warning' ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="16" x2="12" y2="12"/>
                <line x1="12" y1="8" x2="12.01" y2="8"/>
              </svg>
            )}
          </div>
          <div className={styles.cuerpo}>
            {description ? (
              <p className={styles.mensaje}>{description}</p>
            ) : (
              <p className={styles.mensaje}>
                Esta acción no se puede deshacer. {nombreEntidad && (
                  <>Se eliminará permanentemente <span className={styles.entidadNombre}>“{nombreEntidad}”</span>.</>
                )}
              </p>
            )}
          </div>
        </div>

        <div className={styles.acciones}>
          <Button
            ref={cancelBtnRef}
            variant="ghost"
            onClick={onClose}
            disabled={loading}
            type="button"
          >
            {cancelLabel}
          </Button>
          <Button
            variant={variant === 'danger' ? 'danger' : 'primary'}
            onClick={onConfirm}
            disabled={loading}
            type="button"
          >
            {loading ? 'Procesando...' : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
