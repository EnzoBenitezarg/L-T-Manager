'use client';

import { useState, useEffect, useCallback } from 'react';
import Button from '@/components/ui/Button';
import Icono from '@/components/ui/Icono';
import { toast } from '@/lib/toast';
import { diaLegible } from '@/lib/fecha';
import styles from './RiesgoPanel.module.css';

export default function RiesgoPanel() {
  const [candidatos, setCandidatos] = useState(null);
  const [seleccion, setSeleccion] = useState(new Set());
  const [dias, setDias] = useState(30);
  const [generando, setGenerando] = useState(false);

  const cargar = useCallback(async () => {
    const r = await fetch('/api/mensajes-programados?candidatos=1');
    const d = await r.json().catch(() => ({}));
    const lista = Array.isArray(d.candidatos) ? d.candidatos : [];
    setCandidatos(lista);
    if (d.dias) setDias(d.dias);
    setSeleccion((prev) => new Set(lista.filter((c) => prev.has(c.id) && !c.yaGenerado).map((c) => c.id)));
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const elegibles = (candidatos || []).filter((c) => !c.yaGenerado);
  const seleccionados = (candidatos || []).filter((c) => seleccion.has(c.id));

  const toggle = (id) => {
    const next = new Set(seleccion);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSeleccion(next);
  };

  const toggleTodos = () => {
    if (seleccion.size === elegibles.length) setSeleccion(new Set());
    else setSeleccion(new Set(elegibles.map((c) => c.id)));
  };

  const generar = async () => {
    const ids = seleccionados.map((c) => c.id);
    if (ids.length === 0) return;
    setGenerando(true);
    try {
      const res = await fetch('/api/mensajes-programados', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'reactivar', clienteIds: ids }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'No se pudieron generar los mensajes');
      toast.success(
        d.generados > 0
          ? `${d.generados} mensaje${d.generados !== 1 ? 's' : ''} listo${d.generados !== 1 ? 's' : ''} para reactivar clientes`
          : 'Ya se les avisó a todos estos clientes'
      );
      await cargar();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setGenerando(false);
    }
  };

  return (
    <div className={styles.panel}>
      <p className={styles.intro}>
        Clientes con teléfono que no tuvieron turnos en los últimos {dias} días. Marcalos y generá
        el mensaje de reactivación; quedará en el buzón automático listo para enviar por WhatsApp.
      </p>

      {candidatos === null ? (
        <div className={styles.empty}>Cargando...</div>
      ) : candidatos.length === 0 ? (
        <div className={styles.empty}>
          No hay clientes en riesgo: todos volvieron o estuvieron por tu negocio recientemente.
        </div>
      ) : (
        <>
          <div className={styles.listHead}>
            <label className={styles.selectAll}>
              <input
                type="checkbox"
                checked={elegibles.length > 0 && seleccion.size === elegibles.length}
                onChange={toggleTodos}
              />
              <span>{elegibles.length} clientes para reactivar</span>
            </label>
            <span className={styles.count}>{seleccion.size} seleccionados</span>
          </div>

          <div className={styles.list}>
            {candidatos.map((c) => (
              <div key={c.id} className={styles.fila}>
                <label className={styles.filaLabel}>
                  <input
                    type="checkbox"
                    checked={seleccion.has(c.id)}
                    disabled={c.yaGenerado}
                    onChange={() => toggle(c.id)}
                  />
                  <span className={styles.filaNombre}>{c.nombre}</span>
                  <span className={styles.filaMeta}>
                    {c.ultimoTurno ? `sin turnos desde ${diaLegible(c.ultimoTurno)}` : 'sin turnos registrados'}
                    {c.etiquetas ? ` · ${c.etiquetas}` : ''}
                  </span>
                </label>
                {c.yaGenerado && (
                  <span className={styles.yaAvisado}>Ya avisado</span>
                )}
              </div>
            ))}
          </div>

          <div className={styles.acciones}>
            <Button onClick={generar} disabled={generando || seleccionados.length === 0}>
              <Icono nombre="bell" size={15} />
              {generando
                ? 'Generando...'
                : `Generar ${seleccionados.length ? `${seleccionados.length} mensaje${seleccionados.length !== 1 ? 's' : ''}` : 'mensajes'}`}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}