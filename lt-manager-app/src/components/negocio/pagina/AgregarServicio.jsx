'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import { toast } from '@/lib/toast';
import h from '../HorariosReservas.module.css';
import styles from '../TuPagina.module.css';

const DURACIONES = [15, 20, 30, 45, 60, 90, 120];
const textoDuracion = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' 30' : ''}`);

// Alta rápida de un servicio sin salir de la página. Guarda al momento.
export default function AgregarServicio({ conDuracion, onAgregado }) {
  const [nuevo, setNuevo] = useState({ nombre: '', precio: '', duracion: '30', descripcion: '' });
  const [agregando, setAgregando] = useState(false);

  async function agregar(e) {
    e.preventDefault();
    setAgregando(true);
    try {
      const r = await fetch('/api/servicios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...nuevo, precio: Number(nuevo.precio), duracion: Number(nuevo.duracion) || 30 }),
      });
      const d = await r.json();
      if (!r.ok) return toast.error(d.error || 'No se pudo agregar');
      const s = d.servicio || d;
      onAgregado(s);
      setNuevo({ nombre: '', precio: '', duracion: nuevo.duracion, descripcion: '' });
      toast.success(`"${s.nombre}" ya aparece en tu página.`);
    } catch {
      toast.error('Error de conexión. Probá de nuevo.');
    } finally {
      setAgregando(false);
    }
  }

  return (
    <form className={`${h.bloque} ${styles.nuevo}`} onSubmit={agregar}>
      <h3 className={styles.nuevoTitulo}>Agregar un servicio</h3>
      <div className={styles.nuevoCampos}>
        <label className={`${styles.campo} ${styles.nuevoNombre}`}>
          <span className={styles.etiqueta}>Nombre</span>
          <input className={styles.input} required maxLength={80} value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} placeholder="Ej: Corte + barba" />
        </label>
        <label className={styles.campo}>
          <span className={styles.etiqueta}>Precio</span>
          <input className={styles.input} required type="number" min="1" step="1" inputMode="numeric" value={nuevo.precio} onChange={(e) => setNuevo({ ...nuevo, precio: e.target.value })} placeholder="9000" />
        </label>
        {conDuracion && (
          <label className={styles.campo}>
            <span className={styles.etiqueta}>Dura</span>
            <select className={h.select} value={nuevo.duracion} onChange={(e) => setNuevo({ ...nuevo, duracion: e.target.value })}>
              {DURACIONES.map((m) => (
                <option key={m} value={m}>{textoDuracion(m)}</option>
              ))}
            </select>
          </label>
        )}
        <label className={`${styles.campo} ${styles.campoAncho}`}>
          <span className={styles.etiqueta}>Descripción corta (opcional)</span>
          <input className={styles.input} maxLength={120} value={nuevo.descripcion} onChange={(e) => setNuevo({ ...nuevo, descripcion: e.target.value })} placeholder="Ej: Incluye lavado y toalla caliente" />
        </label>
      </div>
      <Button type="submit" size="sm" disabled={agregando}>{agregando ? 'Agregando…' : 'Agregar servicio'}</Button>
    </form>
  );
}
