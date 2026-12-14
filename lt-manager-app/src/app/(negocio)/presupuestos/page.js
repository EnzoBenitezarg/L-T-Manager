'use client';

import Icono from '@/components/ui/Icono';
import MenuAcciones from '@/components/ui/MenuAcciones';
import { guardar } from '@/lib/guardar';
import { confirmar } from '@/lib/confirmar';
import { useState, useEffect, useCallback } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Cifra from '@/components/ui/Cifra';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import ComboBox from '@/components/ui/ComboBox';
import PresupuestoPDFBtn from '@/components/negocio/PresupuestoPDFBtn';
import AIResultBadge from '@/components/negocio/AIResultBadge';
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

const ACCION = {
  ENVIADO: 'Ya lo mandé',
  APROBADO: 'Lo aceptaron',
  COBRADO: 'Ya lo pagaron',
  VENCIDO: 'Marcar vencido',
};

function enviarWhatsApp(p, mensaje) {
  const telefono = (p.cliente?.telefono || '').replace(/[^\d]/g, '');
  window.open(`https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`, '_blank');
}

let itemKey = 1;
const nuevaFila = () => ({ key: itemKey++, descripcion: '', cantidad: '1', precioUnitario: '' });

function PresupuestoForm({ onSave, onCancel, loading }) {
  const [clientes, setClientes] = useState([]);
  const [clienteId, setClienteId] = useState(null);
  const [vigencia, setVigencia] = useState('7');
  const [notas, setNotas] = useState('');
  const [items, setItems] = useState([nuevaFila()]);
  const [pedido, setPedido] = useState('');
  const [iaCargando, setIaCargando] = useState(false);
  const [iaError, setIaError] = useState('');
  const [iaGenerado, setIaGenerado] = useState(false);

  useEffect(() => {
    fetch('/api/clientes').then((r) => r.json()).then(setClientes).catch(() => {});
  }, []);

  const sugerirConIA = async () => {
    setIaCargando(true);
    setIaError('');
    try {
      const res = await fetch('/api/ia/sugerir-presupuesto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pedido }),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) {
        setIaError(d.error || 'La IA no pudo sugerir ítems.');
        setIaCargando(false);
        return;
      }
      setItems(d.items.map((it) => ({
        key: itemKey++,
        descripcion: it.descripcion,
        cantidad: String(it.cantidad),
        precioUnitario: String(it.precioUnitario),
      })));
      if (d.clienteId) setClienteId(d.clienteId);
      else setClienteId(null);
      if (d.notas) setNotas(d.notas);
      setIaGenerado(true);
      setIaCargando(false);
    } catch {
      setIaError('Error de conexión con la IA.');
      setIaCargando(false);
    }
  };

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
      <div className={styles.iaBox}>
        <div className={styles.iaTitle}>Asistente IA 🤖</div>
        <div className={styles.iaHint}>
          Describí qué querés cotizar y la IA arma los ítems con los precios del negocio.
          Ej: «corte + barba + una pomada, y 2 turnos de coloración»
        </div>
        <textarea
          className={styles.iaTextarea}
          value={pedido}
          onChange={(e) => setPedido(e.target.value)}
          placeholder="Corte con barba + 3 productos para llevar..."
          rows={2}
        />
        {iaError && <div className={styles.iaError}>{iaError}</div>}
        <Button type="button" variant="secondary" size="sm" onClick={sugerirConIA} disabled={iaCargando || !pedido.trim()}>
          {iaCargando ? 'Buscando ítems…' : 'Sugerir ítems'}
        </Button>
      </div>

      <div className={styles.label}>Cliente (opcional)</div>
      <ComboBox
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
          <button type="button" className={styles.quitar} onClick={() => setClienteId(null)}><Icono nombre="x" size={18} /></button>
        </div>
      )}

      <Input label="Vigencia (días)" type="number" min="1" value={vigencia}
        onChange={(e) => setVigencia(e.target.value)} />
      <Input label="Notas" value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Condiciones, forma de pago..." />

      <div className={styles.itemsHeader}>
        <div className={styles.label}>Ítems</div>
        {iaGenerado && (
          <AIResultBadge detalle="Borrador generado por IA: revisá precios y cantidades antes de enviar" />
        )}
      </div>
      {items.map((it, i) => (
        <div key={it.key} className={styles.itemRow}>
          <Input label={undefined} placeholder={`Ítem ${i + 1}`} value={it.descripcion}
            onChange={(e) => cambiarItem(it.key, 'descripcion', e.target.value)} />
          <Input label={undefined} type="number" min="1" placeholder="Cant." value={it.cantidad}
            onChange={(e) => cambiarItem(it.key, 'cantidad', e.target.value)} />
          <Input label={undefined} type="number" min="0" step="0.01" placeholder="Precio" value={it.precioUnitario}
            onChange={(e) => cambiarItem(it.key, 'precioUnitario', e.target.value)} />
          <button type="button" className={styles.quitarItem} onClick={() => quitarItem(it.key)}
            disabled={items.length === 1} aria-label="Quitar ítem"><Icono nombre="x" size={18} /></button>
        </div>
      ))}
      <Button type="button" variant="secondary" size="sm" onClick={() => setItems([...items, nuevaFila()])}>
        <Icono nombre="plus" size={18} /> Agregar otro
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
    const ok = await guardar('/api/presupuestos', 'POST', form);
    setSaving(false);
    if (!ok) return;
    await fetchData();
    setShowModal(false);
  };

  const cambiarEstado = async (p, estado) => {
    if (estado === 'COBRADO' && !(await confirmar(`¿Marcar el presupuesto Nº ${p.numero} como cobrado?`, { boton: 'Marcar cobrado', variante: 'primary', detalle: `Son ${fmt(p.total || 0)}.` }))) return;
    if (await guardar(`/api/presupuestos/${p.id}`, 'PATCH', { estado })) await fetchData();
  };

  const eliminar = async (p) => {
    if (!(await confirmar(`¿Eliminar el presupuesto Nº ${p.numero}?`))) return;
    if (await guardar(`/api/presupuestos/${p.id}`, 'DELETE')) await fetchData();
  };

  const totalPendiente = presupuestos
    .filter((p) => p.estado !== 'COBRADO' && p.estado !== 'VENCIDO')
    .reduce((acc, p) => acc + (p.total || 0), 0);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Presupuestos"
        subtitle={<Cifra cargando={loading} ancho="26ch">{`${presupuestos.length} presupuesto${presupuestos.length !== 1 ? 's' : ''} · ${fmt(totalPendiente)} por cobrar`}</Cifra>}
        action={<Button onClick={() => setShowModal(true)}><Icono nombre="plus" size={18} /> Nuevo presupuesto</Button>}
      />

      {loading ? (
        <div className={styles.empty}>Cargando...</div>
      ) : presupuestos.length === 0 ? (
        <div className={styles.empty}>No hay presupuestos todavía. Creá uno para cotizar a tus clientes.</div>
      ) : (
        <div className={styles.list}>
          {presupuestos.map((p) => {
            const pasos = TRANSICIONES[p.estado] || [];
            // Lo que sigue en el camino: se manda, lo aceptan, se cobra.
            const sigue = ['ENVIADO', 'APROBADO', 'COBRADO'].find((est) => pasos.includes(est));
            const meta = ESTADO_META[p.estado] || ESTADO_META.NUEVO;
            const resumen = p.items.map((it) => `${it.descripcion} x${it.cantidad} a ${fmt(it.precioUnitario)}`).join(' | ') || 'Sin ítems';
            const waMsg = `Presupuesto Nº ${p.numero} (${meta.label}): ${p.cliente ? p.cliente.nombre : 'Sin cliente'}: ${resumen}. Total: ${fmt(p.total || 0)}`;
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
                  {sigue && (
                    <Button size="sm" onClick={() => cambiarEstado(p, sigue)}>
                      {ACCION[sigue]}
                    </Button>
                  )}
                  <Button variant="secondary" size="sm" onClick={() => enviarWhatsApp(p, waMsg)}>
                    <Icono nombre="whatsapp" size={18} /> WhatsApp
                  </Button>
                  <PresupuestoPDFBtn presupuesto={p} />
                  <MenuAcciones
                    className={styles.mas}
                    label={`Más opciones del presupuesto ${p.numero}`}
                    items={[
                      ...pasos
                        .filter((est) => est !== sigue)
                        .map((est) => ({ id: est, label: ACCION[est], icono: est === 'VENCIDO' ? 'clock' : 'check', onClick: () => cambiarEstado(p, est) })),
                      { id: 'eliminar', label: 'Eliminar', icono: 'trash', tono: 'danger', onClick: () => eliminar(p) },
                    ]}
                  />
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