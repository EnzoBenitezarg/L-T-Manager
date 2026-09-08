'use client';

import { useState, useEffect, useCallback } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import SelectBusqueda from '@/components/ui/SelectBusqueda';
import Icono from '@/components/ui/Icono';
import styles from './giftcards.module.css';

const fmt = (n) => '$' + Number(n).toLocaleString('es-AR');
const fmtFecha = (d) => new Date(d).toLocaleDateString('es-AR');

function GiftCardForm({ onSave, onCancel, loading }) {
  const [monto, setMonto] = useState('');
  const [clientes, setClientes] = useState([]);
  const [clienteId, setClienteId] = useState(null);

  useEffect(() => {
    fetch('/api/clientes').then((r) => r.json()).then(setClientes).catch(() => {});
  }, []);

  const clienteSel = clientes.find((c) => c.id === clienteId);

  const enviar = (e) => {
    e.preventDefault();
    onSave({ monto, clienteId: clienteId ?? null });
  };

  return (
    <form onSubmit={enviar} className={styles.form}>
      <Input label="Monto ($) *" type="number" min="0.01" step="0.01" value={monto}
        onChange={(e) => setMonto(e.target.value)} required />
      <div className={styles.label}>Cliente (opcional)</div>
      <SelectBusqueda
        label=""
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
          <button type="button" className={styles.quitar} onClick={() => setClienteId(null)}><Icono nombre="x" size={14} /></button>
        </div>
      )}
      <div className={styles.formActions}>
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={loading}>{loading ? 'Generando...' : 'Generar tarjeta'}</Button>
      </div>
    </form>
  );
}

function MontoModal({ title, onConfirm, onClose, loading }) {
  const [monto, setMonto] = useState('');
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onConfirm(monto); }} className={styles.form}>
        <Input label="Monto ($) *" type="number" min="0.01" step="0.01" value={monto}
          onChange={(e) => setMonto(e.target.value)} required autoFocus />
        <div className={styles.formActions}>
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={loading || !monto}>{loading ? 'Guardando...' : 'Confirmar'}</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function GiftCardsPage() {
  const [giftCards, setGiftCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [montoModal, setMontoModal] = useState(null);

  const fetchData = useCallback(async () => {
    const res = await fetch('/api/giftcards');
    const data = await res.json();
    setGiftCards(Array.isArray(data) ? data : []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleCrear = async (form) => {
    setSaving(true);
    await fetch('/api/giftcards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    await fetchData();
    setSaving(false);
    setShowModal(false);
  };

  const handleMonto = async (form) => {
    setSaving(true);
    await fetch(`/api/giftcards/${montoModal.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accion: montoModal.accion, monto: form }),
    });
    await fetchData();
    setSaving(false);
    setMontoModal(null);
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Gift Cards"
        subtitle={`${giftCards.length} tarjeta${giftCards.length !== 1 ? 's' : ''}`}
        action={<Button onClick={() => setShowModal(true)}>+ Generar tarjeta</Button>}
      />

      {loading ? (
        <div className={styles.empty}>Cargando...</div>
      ) : giftCards.length === 0 ? (
        <div className={styles.empty}>No hay gift cards todavía. Generá una para empezar.</div>
      ) : (
        <div className={styles.grid}>
          {giftCards.map((gc) => {
            const pct = gc.monto > 0 ? Math.max(0, Math.min(100, (gc.saldo / gc.monto) * 100)) : 0;
            const sinSaldo = gc.saldo <= 0;
            const msg = `¡Tenés una gift card de $${gc.monto}! Código: ${gc.codigo}. Usala en nuestro negocio.`;
            return (
              <Card key={gc.id} className={styles.card}>
                <div className={styles.cardHead}>
                  <span className={styles.codigo}>{gc.codigo}</span>
                  <span className={`${styles.saldo} ${sinSaldo ? styles.sinSaldo : ''}`}>
                    {sinSaldo ? 'Sin saldo' : fmt(gc.saldo)}
                  </span>
                </div>
                <div className={styles.bar}>
                  <div className={styles.barFill} style={{ width: `${pct}%` }} />
                </div>
                <div className={styles.meta}>
                  <span className={styles.montoTotal}>Monto total: {fmt(gc.monto)}</span>
                  <span className={styles.cliente}>{gc.cliente ? gc.cliente.nombre : 'Sin asignar'}</span>
                </div>
                <div className={styles.fecha}>{fmtFecha(gc.creadoEn)}</div>
                <div className={styles.actions}>
                  <Button variant="secondary" size="sm" disabled={sinSaldo}
                    onClick={() => setMontoModal({ id: gc.id, accion: 'CANJEAR' })}>Canjear</Button>
                  <Button variant="secondary" size="sm"
                    onClick={() => setMontoModal({ id: gc.id, accion: 'RECARGAR' })}>Recargar</Button>
                  <Button variant="ghost" size="sm"
                    onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')}>
                    WhatsApp
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {showModal && (
        <Modal title="Generar tarjeta" onClose={() => setShowModal(false)}>
          <GiftCardForm onSave={handleCrear} onCancel={() => setShowModal(false)} loading={saving} />
        </Modal>
      )}

      {montoModal && (
        <MontoModal
          title={montoModal.accion === 'CANJEAR' ? 'Canjear gift card' : 'Recargar gift card'}
          onConfirm={(monto) => handleMonto(monto)}
          onClose={() => setMontoModal(null)}
          loading={saving}
        />
      )}
    </div>
  );
}