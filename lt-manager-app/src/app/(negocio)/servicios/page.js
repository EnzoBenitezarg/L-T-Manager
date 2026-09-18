'use client';

import { useState, useEffect, useCallback } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import EmptyState from '@/components/ui/EmptyState';
import Skeleton from '@/components/ui/Skeleton';
import MenuAcciones from '@/components/ui/MenuAcciones';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Icono from '@/components/ui/Icono';
import { toast } from '@/lib/toast';
import styles from './servicios.module.css';
import { esRubroRetail, RUBROS } from '@/lib/navegacion';

const RUBRO_META = {
  BARBERIA: { label: 'Duración', unidad: 'min' },
  ESTETICA: { label: 'Duración', unidad: 'min' },
  GIMNASIO: { label: 'Duración', unidad: 'días', sugerencias: ['Mensual', 'Trimestral', 'Anual'] },
  COMERCIO: { label: 'Duración', unidad: 'días' },
  ALMACEN: { label: 'Duración', unidad: 'días', sugerencias: ['Delivery', 'Envío', 'Pedido'] },
  CARNICERIA: { label: 'Corte', unidad: 'días', sugerencias: ['Vacío', 'Asado', 'Milanesa', 'Pollo'] },
  VERDULERIA: { label: 'Producto', unidad: 'días', sugerencias: ['Tomate', 'Papa', 'Lechuga', 'Banana'] },
  FERRETERIA: { label: 'Artículo', unidad: 'días', sugerencias: ['Clavos', 'Tornillos', 'Pintura', 'Cemento'] },
  FARMACIA: { label: 'Producto', unidad: 'días', sugerencias: ['Analgésico', 'Jabón', 'Protector solar', 'Alcohol'] },
  RESTAURANTE: { label: 'Preparación', unidad: 'min', sugerencias: ['Milanesa', 'Pizza', 'Hamburguesa', 'Ensalada'] },
  LAVANDERIA: { label: 'Plazo', unidad: 'días', sugerencias: ['Lavado', 'Planchado', 'Lavado + Planchado'] },
};

const ICONO_RUBRO = Object.fromEntries(RUBROS.map((r) => [r.key, r.icono]));

function precioLegible(precio) {
  return `$${Number(precio).toLocaleString('es-AR')}`;
}

function ServicioForm({ inicial, onSave, onCancel, loading, rubro, conDuracion }) {
  const meta = RUBRO_META[rubro] || RUBRO_META.BARBERIA;
  const [form, setForm] = useState(
    inicial || { nombre: '', descripcion: '', precio: '', duracion: conDuracion ? '30' : '' }
  );
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const handleSubmit = (e) => { e.preventDefault(); onSave(form); };

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <div className={styles.campo}>
        <Input
          label="Nombre *"
          name="nombre"
          value={form.nombre}
          onChange={handleChange}
          required
          autoFocus
          placeholder="Ej: Corte de cabello"
        />
        {meta.sugerencias && (
          <div className={styles.sugerencias}>
            {meta.sugerencias.map((s) => (
              <button
                key={s}
                type="button"
                className={styles.sugerencia}
                aria-label={`Usar "${s}" como nombre`}
                onClick={() => setForm((f) => ({ ...f, nombre: s }))}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      <Input
        label="Descripción"
        name="descripcion"
        value={form.descripcion || ''}
        onChange={handleChange}
        placeholder="Descripción opcional"
      />

      <div className={styles.row}>
        <Input
          label="Precio ($) *"
          name="precio"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={form.precio}
          onChange={handleChange}
          required
          placeholder="0.00"
        />
        {conDuracion && (
          <Input
            label={`${meta.label} (${meta.unidad})`}
            name="duracion"
            type="number"
            inputMode="numeric"
            min="1"
            step={meta.unidad === 'min' ? '5' : '1'}
            value={form.duracion}
            onChange={handleChange}
            placeholder="30"
          />
        )}
      </div>

      <div className={styles.formActions}>
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={loading}>{loading ? 'Guardando...' : 'Guardar'}</Button>
      </div>
    </form>
  );
}

export default function ServiciosPage() {
  const [servicios, setServicios] = useState([]);
  const [rubro, setRubro] = useState('BARBERIA');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [aEliminar, setAEliminar] = useState(null);
  const [borrando, setBorrando] = useState(false);

  const conDuracion = !esRubroRetail(rubro);
  const meta = RUBRO_META[rubro] || RUBRO_META.BARBERIA;
  const iconoRubro = ICONO_RUBRO[rubro] || 'tag';

  const fetchData = useCallback(async () => {
    const [sRes, nRes] = await Promise.all([
      fetch('/api/servicios'),
      fetch('/api/negocios/activo'),
    ]);
    const data = await sRes.json().catch(() => null);
    setServicios(Array.isArray(data) ? data : []);
    try {
      const nD = await nRes.json();
      if (nD.negocio?.rubro) setRubro(nD.negocio.rubro);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const openNew = () => { setEditing(null); setShowModal(true); };
  const openEdit = (s) => { setEditing(s); setShowModal(true); };
  const closeModal = () => { setShowModal(false); setEditing(null); };

  const handleSave = async (form) => {
    setSaving(true);
    const url = editing ? `/api/servicios/${editing.id}` : '/api/servicios';
    const method = editing ? 'PUT' : 'POST';
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error || 'No se pudo guardar el servicio');
        return;
      }
      await fetchData();
      toast.success(editing ? 'Servicio actualizado' : 'Servicio agregado');
      closeModal();
    } catch {
      toast.error('Error de conexión');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!aEliminar) return;
    setBorrando(true);
    try {
      const res = await fetch(`/api/servicios/${aEliminar.id}`, { method: 'DELETE' });
      if (!res.ok) {
        toast.error('No se pudo eliminar el servicio');
        return;
      }
      await fetchData();
      toast.success('Servicio eliminado');
      setAEliminar(null);
    } catch {
      toast.error('Error de conexión');
    } finally {
      setBorrando(false);
    }
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Servicios"
        subtitle={`${servicios.length} servicio${servicios.length !== 1 ? 's' : ''} configurado${servicios.length !== 1 ? 's' : ''}`}
        action={
          <Button onClick={openNew}>
            <Icono nombre="plus" size={16} /> Nuevo servicio
          </Button>
        }
      />

      {loading ? (
        <div className={styles.lista}>
          {[...Array(6)].map((_, i) => (
            <div key={i} className={styles.filaEsqueleto}>
              <div className={styles.esqueletoTexto}>
                <Skeleton width={i % 3 === 0 ? '38%' : '52%'} height="0.95rem" />
                <Skeleton width={i % 2 === 0 ? '64%' : '46%'} height="0.7rem" />
              </div>
              <Skeleton width="72px" height="1rem" />
            </div>
          ))}
        </div>
      ) : servicios.length === 0 ? (
        <EmptyState
          className={styles.vacio}
          icono={iconoRubro}
          titulo="Todavía no cargaste servicios"
          detalle={`Sumá lo que ofrecés con su precio${conDuracion ? ' y lo que dura' : ''}. Después lo elegís al agendar y al cobrar.`}
        >
          <Button onClick={openNew}>
            <Icono nombre="plus" size={16} /> Nuevo servicio
          </Button>
        </EmptyState>
      ) : (
        <ul className={styles.lista}>
          {servicios.map((s) => (
            <li key={s.id} className={styles.fila}>
              <button
                type="button"
                className={styles.filaMain}
                onClick={() => openEdit(s)}
                aria-label={`Editar ${s.nombre}, ${precioLegible(s.precio)}${conDuracion ? `, ${s.duracion} ${meta.unidad}` : ''}`}
              >
                <span className={styles.filaTexto}>
                  <span className={styles.filaNombre}>{s.nombre}</span>
                  {s.descripcion ? (
                    <span className={styles.filaSub}>{s.descripcion}</span>
                  ) : (
                    <span className={`${styles.filaSub} ${styles.filaSubVacia}`}>Sin descripción</span>
                  )}
                </span>
                <span className={styles.filaDatos}>
                  <span className={styles.precio}>{precioLegible(s.precio)}</span>
                  {conDuracion && (
                    <span className={styles.duracion}>
                      <Icono nombre="clock" size={13} /> {s.duracion} {meta.unidad}
                    </span>
                  )}
                </span>
              </button>
              <MenuAcciones
                label={`Acciones de ${s.nombre}`}
                items={[
                  { id: 'editar', label: 'Editar', icono: 'edit', onClick: () => openEdit(s) },
                  { id: 'eliminar', label: 'Eliminar', icono: 'trash', tono: 'danger', onClick: () => setAEliminar(s) },
                ]}
              />
            </li>
          ))}
        </ul>
      )}

      {showModal && (
        <Modal title={editing ? 'Editar servicio' : 'Nuevo servicio'} onClose={closeModal}>
          <ServicioForm inicial={editing} onSave={handleSave} onCancel={closeModal} loading={saving} rubro={rubro} conDuracion={conDuracion} />
        </Modal>
      )}

      <ConfirmDialog
        isOpen={!!aEliminar}
        onClose={() => setAEliminar(null)}
        onConfirm={handleDelete}
        title="Eliminar servicio"
        nombreEntidad={aEliminar?.nombre}
        description="Se borra del catálogo y deja de estar disponible al agendar. Si ya tiene turnos asociados, no se puede eliminar."
        confirmLabel="Eliminar"
        variant="danger"
        loading={borrando}
      />
    </div>
  );
}
