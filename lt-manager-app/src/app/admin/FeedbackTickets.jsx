'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import Pill from '@/components/ui/Pill';
import { toast } from '@/components/ui/Toast';
import styles from './page.module.css';

const TIPO_TONO = { PROBLEMA: 'red', IDEA: 'accent', AYUDA: 'yellow' };
const TIPO_TEXTO = { PROBLEMA: 'Problema', IDEA: 'Idea', AYUDA: 'Ayuda' };
const ESTADO_TONO = { NUEVO: 'yellow', EN_CURSO: 'accent', RESUELTO: 'green' };
const ESTADO_TEXTO = { NUEVO: 'Nuevo', EN_CURSO: 'En curso', RESUELTO: 'Resuelto' };
const MAX_RESPUESTA = 1500;

export default function FeedbackTickets({ tickets }) {
  const [items, setItems] = useState(tickets);
  const [respuestas, setRespuestas] = useState({});
  const [desplegados, setDesplegados] = useState({});
  const [cargando, setCargando] = useState(new Set());

  function alternarCargando(id) {
    setCargando((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function aplicarParche(id, parche) {
    setItems((prev) => prev.map((t) => (t.id === id ? { ...t, ...parche } : t)));
  }

  async function cambiarEstado(t, estado) {
    alternarCargando(t.id);
    try {
      const res = await fetch(`/api/feedback/${t.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'No se pudo actualizar el estado');
        return;
      }
      const nuevo = data.ticket?.estado || estado;
      aplicarParche(t.id, { estado: nuevo });
      toast.success(`Ticket #${t.id} en ${ESTADO_TEXTO[nuevo] || nuevo}`);
    } catch {
      toast.error('No se pudo actualizar. Revisá tu conexión.');
    } finally {
      alternarCargando(t.id);
    }
  }

  async function guardarRespuesta(t) {
    const respuesta = (respuestas[t.id] || '').trim();
    alternarCargando(t.id);
    try {
      const res = await fetch(`/api/feedback/${t.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ respuesta }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'No se pudo guardar la respuesta');
        return;
      }
      aplicarParche(t.id, { respuesta: data.ticket?.respuesta || respuesta || null });
      setRespuestas((prev) => ({ ...prev, [t.id]: '' }));
      setDesplegados((prev) => ({ ...prev, [t.id]: false }));
      toast.success('Respuesta guardada');
    } catch {
      toast.error('No se pudo guardar. Revisá tu conexión.');
    } finally {
      alternarCargando(t.id);
    }
  }

  return (
    <div className={styles.rows}>
      {items.map((t) => (
        <div key={t.id} className={styles.feedbackRow}>
          <div className={styles.feedbackHead}>
            <Pill tone={TIPO_TONO[t.tipo] || 'neutral'}>{TIPO_TEXTO[t.tipo] || t.tipo}</Pill>
            <Pill tone={ESTADO_TONO[t.estado] || 'neutral'}>{ESTADO_TEXTO[t.estado] || t.estado}</Pill>
            <span className={styles.feedbackMeta}>
              {t.negocioNombre || 'Sin negocio'} · {t.fecha}
            </span>
          </div>

          <p className={styles.feedbackMensaje}>{t.mensaje}</p>
          {t.ruta && <span className={styles.feedbackRuta}>{t.ruta}</span>}

          {t.respuesta && (
            <div className={styles.ticketRespuesta}>
              <span className={styles.ticketRespuestaLabel}>Respuesta:</span>
              <span className={styles.ticketRespuestaTexto}>{t.respuesta}</span>
            </div>
          )}

          <div className={styles.ticketAcciones}>
            <Button
              size="sm"
              variant={t.estado === 'EN_CURSO' ? 'primary' : 'ghostAccent'}
              disabled={cargando.has(t.id) || t.estado === 'EN_CURSO'}
              aria-pressed={t.estado === 'EN_CURSO'}
              onClick={() => cambiarEstado(t, 'EN_CURSO')}
            >
              En curso
            </Button>
            <Button
              size="sm"
              variant={t.estado === 'RESUELTO' ? 'success' : 'ghostGreen'}
              disabled={cargando.has(t.id) || t.estado === 'RESUELTO'}
              aria-pressed={t.estado === 'RESUELTO'}
              onClick={() => cambiarEstado(t, 'RESUELTO')}
            >
              Resuelto
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={cargando.has(t.id)}
              onClick={() => setDesplegados((prev) => ({ ...prev, [t.id]: !prev[t.id] }))}
            >
              {desplegados[t.id] ? 'Cerrar respuesta' : t.respuesta ? 'Editar respuesta' : 'Responder'}
            </Button>
          </div>

          {desplegados[t.id] && (
            <div className={styles.ticketForm}>
              <textarea
                className={styles.ticketTextarea}
                value={respuestas[t.id] || ''}
                onChange={(e) =>
                  setRespuestas((prev) => ({ ...prev, [t.id]: e.target.value }))
                }
                maxLength={MAX_RESPUESTA}
                rows={3}
                placeholder="Dejá una respuesta visible para el usuario…"
                aria-label={`Respuesta del ticket ${t.id}`}
              />
              <div className={styles.ticketFormAcciones}>
                <Button
                  size="sm"
                  variant="primary"
                  disabled={cargando.has(t.id)}
                  onClick={() => guardarRespuesta(t)}
                >
                  Guardar respuesta
                </Button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}