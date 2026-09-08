'use client';

import { useState, useEffect, useCallback } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import Pill from '@/components/ui/Pill';
import styles from './promos.module.css';

const TIPOS = [
  { value: 'DESCUENTO_PCT', label: 'Descuento porcentaje (%)' },
  { value: 'DESCUENTO_FIJO', label: 'Descuento fijo ($)' },
];

function PromoForm({ inicial, onSave, onCancel, loading }) {
  const [form, setForm] = useState(() => {
    if (inicial) {
      return {
        nombre: inicial.nombre || '',
        tipo: inicial.tipo || 'DESCUENTO_PCT',
        valor: inicial.valor ?? '',
        activa: inicial.activa ?? true,
        hasta: inicial.hasta ? inicial.hasta.slice(0, 10) : '',
      };
    }
    return { nombre: '', tipo: 'DESCUENTO_PCT', valor: '', activa: true, hasta: '' };
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className={styles.form}>
      <Input label="Nombre de la promo *" name="nombre" value={form.nombre} onChange={handleChange} required />
      <div className={styles.label}>Tipo de descuento</div>
      <select name="tipo" value={form.tipo} onChange={handleChange} className={styles.select}>
        {TIPOS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
      </select>
      <Input
        label={form.tipo === 'DESCUENTO_PCT' ? 'Porcentaje de descuento *' : 'Monto fijo de descuento *'}
        name="valor"
        type="number"
        step="0.01"
        min="0.01"
        value={form.valor}
        onChange={handleChange}
        required
      />
      <Input label="Vigente hasta (opcional)" name="hasta" type="date" value={form.hasta} onChange={handleChange} />
      <label className={styles.checkLabel}>
        <input type="checkbox" name="activa" checked={form.activa} onChange={handleChange} />
        <span>Activa</span>
      </label>
      <div className={styles.formActions}>
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={loading}>{loading ? 'Guardando...' : 'Guardar'}</Button>
      </div>
    </form>
  );
}

export default function PromosPage() {
  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);

  const fetchData = useCallback(async () => {
    const res = await fetch('/api/promos');
    setPromos(await res.json());
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleSave = async (form) => {
    setSaving(true);
    const url = editing ? `/api/promos/${editing.id}` : '/api/promos';
    const method = editing ? 'PATCH' : 'POST';
    await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: form.nombre,
        tipo: form.tipo,
        valor: Number(form.valor),
        activa: form.activa,
        hasta: form.hasta || null,
      }),
    });
    await fetchData();
    setSaving(false);
    setShowModal(false);
    setEditing(null);
  };

  const handleToggle = async (promo) => {
    await fetch(`/api/promos/${promo.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activa: !promo.activa }),
    });
    await fetchData();
  };

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar esta promo?')) return;
    await fetch(`/api/promos/${id}`, { method: 'DELETE' });
    await fetchData();
  };

  const formatValor = (promo) => {
    if (promo.tipo === 'DESCUENTO_PCT') return `${promo.valor}% dto`;
    return `$${Number(promo.valor).toLocaleString('es-AR')} dto`;
  };

  const shareWhatsApp = (promo) => {
    const desc = formatValor(promo);
    const text = `🎉 ¡Aprovechá! ${promo.nombre} en tu negocio: ${desc}. Escribinos o reservá tu turno.`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Promos y Descuentos"
        subtitle={`${promos.length} promo${promos.length !== 1 ? 's' : ''}`}
        action={
          <Button onClick={() => { setEditing(null); setShowModal(true); }}>+ Promo</Button>
        }
      />

      {loading ? (
        <div className={styles.empty}>Cargando...</div>
      ) : promos.length === 0 ? (
        <div className={styles.empty}>No hay promos creadas. Creá una para ofrecer descuentos a tus clientes.</div>
      ) : (
        <div className={styles.grid}>
          {promos.map((promo) => (
            <Card key={promo.id} className={styles.promoCard}>
              <div className={styles.promoInfo}>
                <div className={styles.promoNombre}>{promo.nombre}</div>
                <Pill tone={promo.tipo === 'DESCUENTO_PCT' ? 'accent' : 'green'} className={styles.promoValor}>
                  {formatValor(promo)}
                </Pill>
                <div className={styles.promoMeta}>
                  <span className={promo.activa ? styles.estadoActiva : styles.estadoInactiva}>
                    {promo.activa ? 'Activa' : 'Inactiva'}
                  </span>
                  {promo.hasta && (
                    <span className={styles.promoFecha}>
                      Hasta {new Date(promo.hasta).toLocaleDateString('es-AR')}
                    </span>
                  )}
                  <span className={styles.promoFecha}>
                    Creada {new Date(promo.creadoEn).toLocaleDateString('es-AR')}
                  </span>
                </div>
              </div>
              <div className={styles.promoActions}>
                <Button variant="ghost" size="sm" onClick={() => handleToggle(promo)}>
                  {promo.activa ? 'Desactivar' : 'Activar'}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => shareWhatsApp(promo)}>
                  WhatsApp
                </Button>
                <Button variant="ghost" size="sm" onClick={() => { setEditing(promo); setShowModal(true); }}>Editar</Button>
                <Button variant="ghostRed" size="iconSm" onClick={() => handleDelete(promo.id)}>Eliminar</Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {showModal && (
        <Modal title={editing ? 'Editar promo' : 'Nueva promo'} onClose={() => { setShowModal(false); setEditing(null); }}>
          <PromoForm inicial={editing} onSave={handleSave} onCancel={() => { setShowModal(false); setEditing(null); }} loading={saving} />
        </Modal>
      )}
    </div>
  );
}
