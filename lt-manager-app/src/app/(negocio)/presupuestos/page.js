'use client';

import { useState, useEffect, useCallback } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import SelectBusqueda from '@/components/ui/SelectBusqueda';
import styles from './presupuestos.module.css';

const fmt = (n) => '$' + Number(n).toLocaleString('es-AR');
const fmtFecha = (d) => new Date(d).toLocaleDateString('es-AR');

const ESTADO_META = {
  NUEVO: { label: 'Nuevo', cls: 'nuevo' },
  ENVIADO: { label: 'Enviado', cls: 'enviado' },
  APROBADO: { label: 'Aprobado', cls: 'aprobado' },
  VENCIDO: { label: 'Vencido', cls: 'vencido' },
  COBRADO: { label: 'Cobrado', cls: 'cobrado' },
};

const TRANSICIONES = {
  NUEVO: ['ENVIADO', 'APROBADO', 'VENCIDO'],
  ENVIADO: ['APROBADO', 'VENCIDO', 'COBRADO'],
  APROBADO: ['COBRADO', 'VENCIDO'],
  VENCIDO: ['ENVIADO', 'APROBADO'],
  COBRADO: [],
};

let itemKey = 1;
const nuevaFila = () => ({ key: itemKey++, descripcion: '', cantidad: '1', precioUnitario: '' });

function PresupuestoForm({ onSave, onCancel, loading }) {
  const [clientes, setClientes] = useState([]);
  const [clienteId, setClienteId] = useState(null);
  const [vigencia, setVigencia] = useState('7');
  const [notas, setNotas] = useState('');
  const [items, setItems] = useState([nuevaFila()]);

  useEffect(() => {
    fetch('/api/clientes').then((r) => r.json()).then(setClientes).catch(() => {});
  }, []);

  const cambiarItem = (key, campo, valor) => {
    setItems(items.map((it) => (it.key === key ? { ...it, [campo]: valor } : it)));
  };

  const quitarItem = (key) => {
    if (items.length > 1) setItems(items.filter((it) => it.key !== key));
  };

  const total = items.reduce((acc, it) => {
    const c = Number(it.cantidad);
    const p = Number(it.precioUnitario);
    return acc + (Number.isFinite(c) && Number.isFinite(p) ? c * p : 0);
  }, 0);

  const clienteSel = clientes.find((c) => c.id === clienteId);

  const enviar = (e) => {
    e.preventDefault();
    onSave({
      clienteId: clienteId ?? null,
      vigenciaDias: Number(vigencia) || 7,
      notas,
      items: items.map(({ descripcion, cantidad, precioUnitario }) => ({
        descripcion, cantidad: Number(cantidad), precioUnitario: Number(precioUnitario),
      })),
    });
  };

  const itemsValidos = items.every((it) => it.descripcion.trim() && Number(it.cantidad) >= 1 && Number(it.precioUnitario) >= 0);

  return (
    <form onSubmit={enviar} className={styles.form}>
      <div className={styles.label}>Cliente (opcional)</div>
      <SelectBusqueda
        options={clientes}
        valueKey="id"
        labelKey="nombre"
        secondary="telefono"
        placeholder={clienteSel ? clienteSel.nombre : 'Seleccionar...'}
        allowClear
        onSelect={(val) => setClienteId(val === clienteId ? null : val)}
      />
      {clienteSel && (
        <div className={styles.seleccionado}>
          {clienteSel.nombre} {clienteSel.telefono ? `· ${clienteSel.telefono}` : ''}
          <button type="button" className={styles.quitar} onClick={() => setClienteId(null)}>✕</button>
        </div>
      )}

      <Input label="Vigencia (días)" type="number" min="1" value={vigencia}
        onChange={(e) => setVigencia(e.target.value)} />
      <Input label="Notas" value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Condiciones, forma de pago..." />

      <div className={styles.label}>Ítems</div>
      {items.map((it, i) => (
        <div key={it.key} className={styles.itemRow}>
          <Input label={undefined} placeholder={`Ítem ${i + 1}`} value={it.descripcion}
            onChange={(e) => cambiarItem(it.key, 'descripcion', e.target.value)} />
          <Input label={undefined} type="number" min="1" placeholder="Cant." value={it.cantidad}
            onChange={(e) => cambiarItem(it.key, 'cantidad', e.target.value)} />
          <Input label={undefined} type="number" min="0" step="0.01" placeholder="Precio" value={it.precioUnitario}
            onChange={(e) => cambiarItem(it.key, 'precioUnitario', e.target.value)} />
          <button type="button" className={styles.quitarItem} onClick={() => quitarItem(it.key)}
            disabled={items.length === 1} aria-label="Quitar ítem">✕</button>
        </div>
      ))}
      <Button type="button" variant="secondary" size="sm" onClick={() => setItems([...items, nuevaFila()])}>
        + Agregar ítem
      </Button>

      <div className={styles.totalVivo}>
        Total: <strong>{fmt(total)}</strong>
      </div>

      <div className={styles.formActions}>
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={loading || items.length === 0 || !itemsValidos}>
          {loading ? 'Guardando...' : 'Crear presupuesto'}
        </Button>
      </div>
    </form>
  );
}

export default function PresupuestosPage() {
  const [presupuestos, setPresupuestos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);

  const fetchData = useCallback(async () => {
    const res = await fetch('/api/presupuestos');
    const data = await res.json();
    setPresupuestos(Array.isArray(data) ? data : []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleCrear = async (form) => {
    setSaving(true);
    await fetch('/api/presupuestos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    await fetchData();
    setSaving(false);
    setShowModal(false);
  };

  const cambiarEstado = async (p, estado) => {
    if (estado === 'COBRADO' && !confirm(`¿Marcar el presupuesto Nº ${p.numero} como cobrado?`)) return;
    await fetch(`/api/presupuestos/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado }),
    });
    await fetchData();
  };

  const eliminar = async (p) => {
    if (!confirm(`¿Eliminar el presupuesto Nº ${p.numero}?`)) return;
    await fetch(`/api/presupuestos/${p.id}`, { method: 'DELETE' });
    await fetchData();
  };

  const totalPendiente = presupuestos
    .filter((p) => p.estado !== 'COBRADO')
    .reduce((acc, p) => acc + (p.total || 0), 0);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Presupuestos"
        subtitle={`${presupuestos.length} presupuesto${presupuestos.length !== 1 ? 's' : ''} · ${fmt(totalPendiente)} pendiente`}
        action={<Button onClick={() => setShowModal(true)}>+ Nuevo presupuesto</Button>}
      />

      {loading ? (
        <div className={styles.empty}>Cargando...</div>
      ) : presupuestos.length === 0 ? (
        <div className={styles.empty}>No hay presupuestos todavía. Creá uno para cotizar a tus clientes.</div>
      ) : (
        <div className={styles.list}>
          {presupuestos.map((p) => {
            const meta = ESTADO_META[p.estado] || ESTADO_META.NUEVO;
            const resumen = p.items.map((it) => `${it.descripcion} x${it.cantidad} @ ${fmt(it.precioUnitario)}`).join(' | ') || 'Sin ítems';
            const waMsg = `Presupuesto Nº ${p.numero} (${meta.label}): ${p.cliente ? p.cliente.nombre : 'Sin cliente'} — ${resumen}. Total: ${fmt(p.total || 0)}`;
            return (
              <Card key={p.id} className={styles.card}>
                <div className={styles.cardHead}>
                  <div className={styles.headLeft}>
                    <span className={styles.numero}>Nº {p.numero}</span>
                    <span className={`${styles.badge} ${styles[meta.cls]}`}>{meta.label}</span>
                  </div>
                  <span className={styles.total}>{fmt(p.total || 0)}</span>
                </div>
                <div className={styles.cliente}>{p.cliente ? p.cliente.nombre : 'Sin cliente'}</div>
                <div className={styles.fecha}>{fmtFecha(p.creadoEn)}</div>
                <div className={styles.items}>
                  {p.items.map((it) => (
                    <div key={it.id} className={styles.itemLine}>
                      <span className={styles.itemDesc}>{it.descripcion}</span>
                      <span className={styles.itemQty}>x{it.cantidad}</span>
                      <span className={styles.itemPrecio}>{fmt(it.precioUnitario)}</span>
                    </div>
                  ))}
                </div>
                {p.notas && <div className={styles.notas}>{p.notas}</div>}
                <div className={styles.actions}>
                  {(TRANSICIONES[p.estado] || []).map((est) => (
                    <Button key={est} variant="ghost" size="sm"
                      onClick={() => cambiarEstado(p, est)}>
                      {est === 'ENVIADO' ? 'Marcar enviado' : est === 'VENCIDO' ? 'Marcar vencido' : est === 'APROBADO' ? 'Aprobar' : 'Cobrar'}
                    </Button>
                  ))}
                  <Button variant="ghostRed" size="iconSm" onClick={() => eliminar(p)}>
                    Eliminar
                  </Button>
                  <Button variant="ghost" size="sm"
                    onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(waMsg)}`, '_blank')}>
                    WhatsApp
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {showModal && (
        <Modal title="Nuevo presupuesto" onClose={() => setShowModal(false)} size="lg">
          <PresupuestoForm onSave={handleCrear} onCancel={() => setShowModal(false)} loading={saving} />
        </Modal>
      )}
    </div>
  );
}