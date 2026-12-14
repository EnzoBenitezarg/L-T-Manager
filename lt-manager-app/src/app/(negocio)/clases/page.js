'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Cifra from '@/components/ui/Cifra';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import Icono from '@/components/ui/Icono';
import EmptyState from '@/components/ui/EmptyState';
import Skeleton from '@/components/ui/Skeleton';
import { toast } from '@/lib/toast';
import styles from './clases.module.css';

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

function isoDe(fecha) {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(
    fecha.getDate()
  ).padStart(2, '0')}`;
}

function fechaLarga(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  const fecha = new Date(a, m - 1, d);
  return `${DIAS[fecha.getDay()]} ${d} de ${fecha.toLocaleDateString('es-AR', { month: 'long' })}`;
}

const FORM_VACIO = { nombre: '', diaSemana: 1, hora: '18:00', duracion: 60, cupo: 12 };

export default function ClasesPage() {
  const [rubro, setRubro] = useState(null);
  const [fecha, setFecha] = useState(isoDe(new Date()));
  const [clases, setClases] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(FORM_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [anotando, setAnotando] = useState(null);

  const fetchTodo = useCallback(async () => {
    setLoading(true);
    try {
      const [resActivo, resClases, resClientes] = await Promise.all([
        fetch('/api/negocios/activo'),
        fetch(`/api/clases?fecha=${fecha}`),
        fetch('/api/clientes'),
      ]);
      const activo = resActivo.ok ? await resActivo.json() : null;
      const cl = resClases.ok ? await resClases.json() : null;
      const cs = resClientes.ok ? await resClientes.json() : [];
      setRubro(activo?.negocio?.rubro || null);
      setClases(Array.isArray(cl?.clases) ? cl.clases : []);
      setClientes(Array.isArray(cs) ? cs : []);
    } finally {
      setLoading(false);
    }
  }, [fecha]);

  useEffect(() => { fetchTodo(); }, [fetchTodo]);

  const totalAnotados = useMemo(
    () => clases.reduce((acc, c) => acc + (c.inscriptos || 0), 0),
    [clases]
  );

  const crear = async (e) => {
    e.preventDefault();
    if (!form.nombre.trim()) {
      toast.error('Ponele un nombre a la clase');
      return;
    }
    setGuardando(true);
    try {
      const res = await fetch('/api/clases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          diaSemana: Number(form.diaSemana),
          cupo: Number(form.cupo),
          duracion: Number(form.duracion),
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || 'No se pudo crear la clase');
        return;
      }
      toast.success('Clase creada');
      setModal(false);
      setForm(FORM_VACIO);
      await fetchTodo();
    } catch {
      toast.error('Error de conexión');
    } finally {
      setGuardando(false);
    }
  };

  const anotar = async (claseId, clienteId) => {
    if (!clienteId) return;
    setAnotando(claseId);
    try {
      const res = await fetch(`/api/clases/${claseId}/inscripciones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clienteId: Number(clienteId), fecha }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || 'No se pudo anotar');
        return;
      }
      await fetchTodo();
    } catch {
      toast.error('Error de conexión');
    } finally {
      setAnotando(null);
    }
  };

  const darDeBaja = async (claseId, clienteId) => {
    try {
      const res = await fetch(`/api/clases/${claseId}/inscripciones`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clienteId, fecha }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || 'No se pudo dar de baja');
        return;
      }
      await fetchTodo();
    } catch {
      toast.error('Error de conexión');
    }
  };

  if (rubro && rubro !== 'GIMNASIO') {
    return (
      <div className={styles.page}>
        <PageHeader title="Clases" subtitle="Agenda semanal con cupo" />
        <Card className={styles.aviso}>
          <p>Las clases están pensadas para gimnasios y estudios.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Clases"
        subtitle={<Cifra cargando={loading} ancho="24ch">{`${clases.length} clases · ${totalAnotados} anotados · ${fechaLarga(fecha)}`}</Cifra>}
        action={<Button size="sm" onClick={() => setModal(true)}>Nueva clase</Button>}
      />

      <div className={styles.toolbar}>
        <button
          type="button"
          className={styles.flecha}
          aria-label="Día anterior"
          onClick={() => {
            const [a, m, d] = fecha.split('-').map(Number);
            const f = new Date(a, m - 1, d - 1);
            setFecha(isoDe(f));
          }}
        >
          <Icono nombre="chevronLeft" size={16} />
        </button>
        <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        <button
          type="button"
          className={styles.flecha}
          aria-label="Día siguiente"
          onClick={() => {
            const [a, m, d] = fecha.split('-').map(Number);
            const f = new Date(a, m - 1, d + 1);
            setFecha(isoDe(f));
          }}
        >
          <Icono nombre="chevronRight" size={16} />
        </button>
      </div>

      {loading ? (
        <div className={styles.grid} aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height="200px" radius="var(--r-lg)" />
          ))}
        </div>
      ) : clases.length === 0 ? (
        <EmptyState
          icono="dumbbell"
          titulo="No hay clases este día"
          detalle="Creá una clase para este día de la semana y empezá a anotar socios."
        >
          <Button size="sm" onClick={() => setModal(true)}>Nueva clase</Button>
        </EmptyState>
      ) : (
        <div className={styles.grid}>
          {clases.map((c) => (
            <Card key={c.id} className={styles.clase}>
              <div className={styles.claseHead}>
                <span className={styles.hora}>{c.hora}</span>
                <span className={styles.cupo}>
                  {c.inscriptos}/{c.cupo}
                </span>
              </div>
              <h3 className={styles.nombre}>{c.nombre}</h3>
              <p className={styles.meta}>{c.duracion} min · {c.lugares} lugares libres</p>

              <div className={styles.barra} aria-hidden="true">
                <span style={{ width: `${Math.min(100, (c.inscriptos / c.cupo) * 100)}%` }} />
              </div>

              <ul className={styles.alumnos}>
                {c.alumnos.length === 0 && <li className={styles.vacio}>Todavía no hay nadie anotado.</li>}
                {c.alumnos.map((a) => (
                  <li key={a.id} className={styles.alumno}>
                    <span>{a.nombre}</span>
                    <button
                      type="button"
                      className={styles.quitar}
                      onClick={() => darDeBaja(c.id, a.id)}
                      aria-label={`Dar de baja a ${a.nombre}`}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>

              <select
                className={styles.select}
                defaultValue=""
                disabled={anotando === c.id || c.lugares === 0}
                onChange={(e) => {
                  anotar(c.id, e.target.value);
                  e.target.value = '';
                }}
              >
                <option value="" disabled>
                  {c.lugares === 0 ? 'Sin cupo' : 'Anotar socio...'}
                </option>
                {clientes.map((cl) => (
                  <option key={cl.id} value={cl.id}>{cl.nombre}</option>
                ))}
              </select>
            </Card>
          ))}
        </div>
      )}

      {modal && (
        <Modal title="Nueva clase" onClose={() => setModal(false)}>
          <form className={styles.form} onSubmit={crear}>
            <label className={styles.campo}>
              <span>Nombre</span>
              <Input
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder="Spinning"
                required
              />
            </label>
            <label className={styles.campo}>
              <span>Día</span>
              <select
                value={form.diaSemana}
                onChange={(e) => setForm({ ...form, diaSemana: e.target.value })}
              >
                {DIAS.map((d, i) => (
                  <option key={d} value={i}>{d}</option>
                ))}
              </select>
            </label>
            <label className={styles.campo}>
              <span>Hora</span>
              <Input
                type="time"
                value={form.hora}
                onChange={(e) => setForm({ ...form, hora: e.target.value })}
              />
            </label>
            <label className={styles.campo}>
              <span>Duración (min)</span>
              <Input
                type="number"
                min="15"
                step="15"
                value={form.duracion}
                onChange={(e) => setForm({ ...form, duracion: e.target.value })}
              />
            </label>
            <label className={styles.campo}>
              <span>Cupo</span>
              <Input
                type="number"
                min="1"
                value={form.cupo}
                onChange={(e) => setForm({ ...form, cupo: e.target.value })}
              />
            </label>
            <div className={styles.acciones}>
              <Button type="button" variant="ghost" onClick={() => setModal(false)}>Cancelar</Button>
              <Button type="submit" disabled={guardando}>
                {guardando ? 'Guardando...' : 'Crear clase'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
