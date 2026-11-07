'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import Icono from '@/components/ui/Icono';
import { toast } from '@/components/ui/Toast';
import styles from './FeedbackBtn.module.css';

// Versión de la app que se manda en el mensaje de WhatsApp (sin datos sensibles).
const APP_VERSION = 'web';
const MAX_MENSAJE = 1000;

const CATEGORIAS = [
  { tipo: 'PROBLEMA', label: 'Un problema', descripcion: 'Algo no funciona como deber\u00eda', icono: 'alertCircle' },
  { tipo: 'IDEA', label: 'Una idea', descripcion: 'Un cambio que le sumar\u00eda', icono: 'sparkles' },
  { tipo: 'AYUDA', label: 'Una duda', descripcion: 'No encuentro c\u00f3mo hacer algo', icono: 'info' },
];

const soporteWa = (process.env.NEXT_PUBLIC_SOPORTE_WA || '').replace(/\D/g, '');

export default function FeedbackBtn({ variant = 'link', negocioNombre }) {
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  function mensajePrefill() {
    const partes = [];
    if (negocioNombre) partes.push(`Negocio: ${negocioNombre}`);
    if (pathname) partes.push(`Pantalla: ${pathname}`);
    partes.push(`Versi\u00f3n: ${APP_VERSION}`);
    return `Hola, les escribo desde B&T Manager. ${partes.join(' \u00b7 ')}`;
  }

  const waLink = soporteWa
    ? `https://wa.me/${soporteWa}?text=${encodeURIComponent(mensajePrefill())}`
    : null;

  // Cerrar con Escape (el Modal base no lo maneja).
  useEffect(() => {
    if (!abierto) return;
    function onKey(e) {
      if (e.key === 'Escape') setAbierto(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [abierto]);

  function cerrar() {
    setAbierto(false);
    setTipo('');
    setMensaje('');
    setError('');
  }

  async function enviar(e) {
    e.preventDefault();
    if (!tipo) {
      setError('Eleg\u00ed una categor\u00eda para tu mensaje.');
      return;
    }
    if (!mensaje.trim()) {
      setError('Contanos qu\u00e9 pas\u00f3 antes de enviar.');
      return;
    }
    setCargando(true);
    setError('');
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo, mensaje: mensaje.trim(), ruta: pathname || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'No se pudo enviar. Intent\u00e1 de nuevo.');
        return;
      }
      toast.success('Gracias, tu mensaje lleg\u00f3 al creador.');
      cerrar();
    } catch {
      setError('No se pudo enviar. Revis\u00e1 tu conexi\u00f3n y prob\u00e1 de nuevo.');
    } finally {
      setCargando(false);
    }
  }

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          className={`${styles.control} ${styles.compact}`}
          onClick={() => setAbierto(true)}
          aria-haspopup="dialog"
        >
          <Icono nombre="message" size={16} />
          <span>Sugerencias</span>
        </button>
      ) : (
        <button
          type="button"
          className={`${styles.control} ${styles.link}`}
          onClick={() => setAbierto(true)}
          aria-haspopup="dialog"
        >
          <Icono nombre="message" size={14} />
          <span>¿Sugerencia o problema? Hablá con el creador</span>
        </button>
      )}

      {abierto && (
        <Modal title="Habl\u00e1 con el creador" onClose={cerrar} size="sm">
          <form className={styles.form} onSubmit={enviar} noValidate>
            <p className={styles.intro}>
              Un mensaje corto alcanza: llega directo al creador y sirve para mejorar la app.
            </p>

            <fieldset className={styles.categorias}>
              <legend className={styles.legend}>¿Qué es?</legend>
              {CATEGORIAS.map((c) => {
                const activa = tipo === c.tipo;
                return (
                  <button
                    key={c.tipo}
                    type="button"
                    className={`${styles.categoria} ${activa ? styles.categoriaActiva : ''}`}
                    aria-pressed={activa}
                    onClick={() => {
                      setTipo(c.tipo);
                      setError('');
                    }}
                  >
                    <Icono nombre={c.icono} size={18} className={styles.categoriaIcono} />
                    <span className={styles.categoriaTexto}>
                      <span className={styles.categoriaLabel}>{c.label}</span>
                      <span className={styles.categoriaDesc}>{c.descripcion}</span>
                    </span>
                    <span className={styles.categoriaCheck} aria-hidden="true" />
                  </button>
                );
              })}
            </fieldset>

            <div className={styles.mensajeBox}>
              <label className={styles.label} htmlFor="feedback-mensaje">
                Contanos qu\u00e9 pas\u00f3
              </label>
              <textarea
                id="feedback-mensaje"
                className={`${styles.textarea} ${error ? styles.textareaError : ''}`}
                value={mensaje}
                onChange={(e) => {
                  setMensaje(e.target.value);
                  setError('');
                }}
                maxLength={MAX_MENSAJE}
                rows={4}
                placeholder="Ej: no me deja cargar el horario del domingo\u2026"
                aria-invalid={!!error}
                aria-describedby={error ? 'feedback-error' : undefined}
              />
              <div className={styles.metaRow}>
                <span className={styles.error} id="feedback-error" role="alert">
                  {error}
                </span>
                <span className={styles.contador} aria-hidden="true">
                  {mensaje.length}/{MAX_MENSAJE}
                </span>
              </div>
            </div>

            <Button type="submit" size="lg" className={styles.enviar} disabled={cargando}>
              {cargando ? 'Enviando\u2026' : 'Enviar mensaje'}
            </Button>

            {waLink && (
              <a className={styles.waLink} href={waLink} target="_blank" rel="noopener noreferrer">
                <Icono nombre="whatsapp" size={16} />
                o escribinos por WhatsApp
              </a>
            )}
          </form>
        </Modal>
      )}
    </>
  );
}