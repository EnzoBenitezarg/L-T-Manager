'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Icono from '@/components/ui/Icono';
import SelectBusqueda from '@/components/ui/SelectBusqueda';
import styles from './cobros.module.css';

const METODOS = ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA'];
const METODOS_ABONO = ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA', 'MERCADO_PAGO'];
const MODO_ICONO = { EFECTIVO: 'cash', TARJETA: 'card', TRANSFERENCIA: 'bank', MERCADO_PAGO: 'bank' };

function CobroForm({ turnosPendientes, onSave, onCancel, loading }) {
  const [form, setForm] = useState({ turnoId: '', monto: '', metodo: 'EFECTIVO', propina: '', descuento: '' });
  const [selectedTurno, setSelectedTurno] = useState(null);

  const handleTurnoChange = (tId) => {
    const turno = turnosPendientes.find((x) => x.id === Number(tId));
    setSelectedTurno(turno);
    setForm({
      ...form,
      turnoId: tId,
      monto: turno ? String(Math.max(0, (turno.servicio?.precio || 0) - (turno.senia || 0))) : '',
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form);
  };

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <div className={styles.formGroup}>
        <label className={styles.label}>Turno pendiente *</label>
        <SelectBusqueda
          options={turnosPendientes.map((t) => ({
            id: t.id,
            nombre: `${t.cliente?.nombre} (${t.servicio?.nombre})`,
            telefono: new Date(t.fecha).toLocaleDateString('es-AR'),
          }))}
          valueKey="id"
          labelKey="nombre"
          secondary="telefono"
          placeholder="Seleccionar turno sin cobrar..."
          searchPlaceholder="🔍 Buscar por cliente o servicio..."
          onSelect={(v) => handleTurnoChange(v)}
        />
      </div>

      {selectedTurno && (
        <>
          <div className={styles.row}>
            <Input
              label="Monto a cobrar ($) *"
              name="monto"
              type="number"
              min="0"
              step="0.01"
              value={form.monto}
              onChange={(e) => setForm({ ...form, monto: e.target.value })}
              required
            />
            <Input
              label="Descuento ($)"
              name="descuento"
              type="number"
              min="0"
              step="0.01"
              value={form.descuento || ''}
              onChange={(e) => setForm({ ...form, descuento: e.target.value })}
              placeholder="Precio amigo"
            />
          </div>
          <Input
            label="Propina ($)"
            name="propina"
            type="number"
            min="0"
            step="0.01"
            value={form.propina || ''}
            onChange={(e) => setForm({ ...form, propina: e.target.value })}
          />
          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="metodo">Método de pago *</label>
            <select id="metodo" name="metodo" value={form.metodo} onChange={(e) => setForm({ ...form, metodo: e.target.value })} required className={styles.select}>
              {METODOS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
        </>
      )}

      <div className={styles.formActions}>
        <Button variant="secondary" onClick={handleNoCobrar} type="button" disabled={!selectedTurno}>Marcar como debe</Button>
        <Button type="submit" disabled={loading || !form.turnoId}>{loading ? 'Registrando...' : 'Registrar cobro'}</Button>
      </div>
    </form>
  );

  function handleNoCobrar() {
    onSave({ ...form, noCobrar: true });
  }
}

function AbonoForm({ deuda, onSave, onCancel, loading }) {
  const [monto, setMonto] = useState('');
  const [metodo, setMetodo] = useState('EFECTIVO');

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(deuda.id, Number(monto), metodo);
      }}
      className={styles.form}
    >
      <div className={styles.formGroup}>
        <label className={styles.label}>Cliente</label>
        <div className={styles.desc}>{deuda.cliente?.nombre} — {deuda.turno?.servicio?.nombre || deuda.concepto}</div>
        <div className={styles.meta}>
          Saldo: ${Number(deuda.saldo).toLocaleString('es-AR')} de ${Number(deuda.total).toLocaleString('es-AR')}
        </div>
      </div>
      <div className={styles.formGroup}>
        <Input
          label="Monto a abonar ($) *"
          name="monto"
          type="number"
          min="0.01"
          step="0.01"
          max={deuda.saldo}
          value={monto}
          onChange={(e) => setMonto(e.target.value)}
          placeholder={String(deuda.saldo)}
          required
          autoFocus
        />
      </div>
      <div className={styles.formGroup}>
        <label className={styles.label} htmlFor="metodoAbono">Método *</label>
        <select id="metodoAbono" name="metodoAbono" value={metodo} onChange={(e) => setMetodo(e.target.value)} className={styles.select}>
          {METODOS_ABONO.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>
      <div className={styles.formActions}>
        <Button variant="secondary" type="button" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={loading || !monto || Number(monto) <= 0}>
          {loading ? 'Guardando...' : 'Registrar abono'}
        </Button>
      </div>
    </form>
  );
}

function NuevaDeudaForm({ clientes, onSave, onCancel, loading }) {
  const [form, setForm] = useState({ clienteId: '', concepto: '', total: '' });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(Number(form.clienteId), form.concepto, Number(form.total));
      }}
      className={styles.form}
    >
      <div className={styles.formGroup}>
        <label className={styles.label}>Cliente *</label>
        <SelectBusqueda
          options={clientes.map((c) => ({ id: c.id, nombre: c.nombre, telefono: c.telefono }))}
          valueKey="id"
          labelKey="nombre"
          secondary="telefono"
          placeholder="Seleccionar cliente..."
          searchPlaceholder="🔍 Buscar cliente..."
          onSelect={(v) => setForm({ ...form, clienteId: v })}
        />
      </div>
      <div className={styles.formGroup}>
        <Input
          label="Concepto *"
          name="concepto"
          value={form.concepto}
          onChange={(e) => setForm({ ...form, concepto: e.target.value })}
          placeholder="Ej: Venta fiada, servicio, etc."
          required
        />
      </div>
      <div className={styles.formGroup}>
        <Input
          label="Total ($) *"
          name="total"
          type="number"
          min="0.01"
          step="0.01"
          value={form.total}
          onChange={(e) => setForm({ ...form, total: e.target.value })}
          required
        />
      </div>
      <div className={styles.formActions}>
        <Button variant="secondary" type="button" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={loading || !form.clienteId || !form.concepto || !form.total}>
          {loading ? 'Guardando...' : 'Crear deuda'}
        </Button>
      </div>
    </form>
  );
}

export default function CobrosPage() {
  const [pagos, setPagos] = useState([]);
  const [turnosPendientes, setTurnosPendientes] = useState([]);
  const [deudores, setDeudores] = useState([]);
  const [tab, setTab] = useState('cobros');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [cobrandoId, setCobrandoId] = useState(null);
  const [mensaje, setMensaje] = useState('');
  const [expressMetodo, setExpressMetodo] = useState('EFECTIVO');
  const [deudas, setDeudas] = useState([]);
  const [totalPendiente, setTotalPendiente] = useState(0);
  const [clientes, setClientes] = useState([]);
  const [showAbonar, setShowAbonar] = useState(false);
  const [abonarDeuda, setAbonarDeuda] = useState(null);
  const [showNuevaDeuda, setShowNuevaDeuda] = useState(false);

  const fetchPagos = useCallback(async () => {
    const res = await fetch('/api/cobros');
    setPagos(await res.json());
    setLoading(false);
  }, []);

  const fetchTurnos = useCallback(async () => {
    const res = await fetch('/api/turnos');
    const all = await res.json();
    setTurnosPendientes(all.filter((t) => !t.pago && t.estado === 'PENDIENTE'));
    setDeudores(all.filter((t) => t.estado === 'FALTA_PAGAR'));
  }, []);

  const fetchDeudas = useCallback(async () => {
    const res = await fetch('/api/deudas');
    const data = await res.json();
    setDeudas(Array.isArray(data.deudas) ? data.deudas : []);
    setTotalPendiente(Number(data.totalPendiente) || 0);
  }, []);

  const fetchClientes = useCallback(async () => {
    const res = await fetch('/api/clientes');
    setClientes(await res.json());
  }, []);

  useEffect(() => {
    fetchPagos();
    fetchTurnos();
    fetchDeudas();
    fetchClientes();
  }, [fetchPagos, fetchTurnos, fetchDeudas, fetchClientes]);

  const handleSave = async (form) => {
    setSaving(true);
    if (form.noCobrar) {
      await fetch('/api/cobros', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turnoId: form.turnoId, accion: 'FALTA_PAGAR' }),
      });
    } else {
      await fetch('/api/cobros', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
    }
    await fetchPagos();
    await fetchTurnos();
    await fetchDeudas();
    setSaving(false);
    setShowModal(false);
  };

  const handleDeuda = async (turnoId, accion) => {
    await fetch('/api/cobros', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turnoId, accion }),
    });
    await fetchTurnos();
    await fetchDeudas();
  };

  const abonar = async (deudaId, monto, metodo) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/deudas/${deudaId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ monto, metodo }),
      });
      if (!res.ok) throw new Error('error');
      showMensaje('✅ Abono registrado');
      await fetchDeudas();
      setShowAbonar(false);
      setAbonarDeuda(null);
    } catch {
      showMensaje('❌ No se pudo registrar el abono');
    } finally {
      setSaving(false);
    }
  };

  const cobrarDeuda = async (d) => {
    if (!confirm(`¿Cobrar la deuda completa de ${d.cliente?.nombre}?`)) return;
    try {
      const res = await fetch(`/api/deudas/${d.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'PAGAR' }),
      });
      if (!res.ok) throw new Error('error');
      showMensaje('✅ Deuda cobrada completa');
      await fetchDeudas();
    } catch {
      showMensaje('❌ No se pudo cobrar la deuda');
    }
  };

  const crearDeuda = async (clienteId, concepto, total) => {
    setSaving(true);
    try {
      const res = await fetch('/api/deudas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clienteId, concepto, total }),
      });
      if (!res.ok) throw new Error('error');
      showMensaje('✅ Deuda creada');
      setShowNuevaDeuda(false);
      await fetchDeudas();
    } catch {
      showMensaje('❌ No se pudo crear la deuda');
    } finally {
      setSaving(false);
    }
  };

  const showMensaje = (texto) => {
    setMensaje(texto);
    setTimeout(() => setMensaje(''), 2500);
  };

  // Cobro rápido: 1 click, monto = precio - seña, método seleccionado
  const cobrarExpress = async (t, metodo = expressMetodo) => {
    setCobrandoId(t.id);
    try {
      const saldo = Math.max(0, (t.servicio?.precio || 0) - (t.senia || 0));
      const res = await fetch('/api/cobros', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turnoId: t.id, monto: saldo, metodo, propina: 0, descuento: 0 }),
      });
      if (!res.ok) throw new Error('error');
      showMensaje(<><Icono nombre={MODO_ICONO[metodo] || 'cash'} size={15} /> Cobrado ${saldo.toLocaleString('es-AR')} — {t.cliente?.nombre} ({metodo})</>);
      await fetchPagos();
      await fetchTurnos();
    } catch {
      showMensaje('❌ No se pudo cobrar');
    } finally {
      setCobrandoId(null);
    }
  };

  const totalServicios = pagos.reduce((acc, p) => acc + Number(p.monto), 0);
  const totalPropinas = pagos.reduce((acc, p) => acc + Number(p.propina || 0), 0);
  const totalDescuentos = pagos.reduce((acc, p) => acc + Number(p.descuento || 0), 0);
  const deudasAbiertas = deudas.filter((d) => d.estado === 'ABIERTA');

  return (
    <div className={styles.page}>
      <PageHeader
        title="Cobros"
        subtitle="Registrá cobros de turnos y seguí a los clientes que quedaron debiendo."
        action={<Button onClick={() => setShowModal(true)}>+ Registrar Cobro</Button>}
      />

      <div className={styles.summary}>
        <div className={styles.sumItem}>
          <div className={styles.sumValue}>${totalServicios.toLocaleString('es-AR')}</div>
          <div className={styles.sumLabel}>Servicios</div>
        </div>
        <div className={styles.sumItem}>
          <div className={styles.sumValue}>${totalPropinas.toLocaleString('es-AR')}</div>
          <div className={styles.sumLabel}>Propinas</div>
        </div>
        <div className={styles.sumItem}>
          <div className={styles.sumValue}>${totalDescuentos.toLocaleString('es-AR')}</div>
          <div className={styles.sumLabel}>Descuentos</div>
        </div>
        <div className={styles.sumItem}>
          <div className={styles.sumValue}>
            ${(totalServicios + totalPropinas).toLocaleString('es-AR')}
          </div>
          <div className={styles.sumLabel}>Total cobrado</div>
        </div>
      </div>

      {mensaje && <div className={styles.toast}>{mensaje}</div>}

      <div className={styles.ccSection}>
        <div className={styles.ccHeader}>
          <div>
            <div className={styles.ccTitle}><Icono nombre="fileText" size={16} /> Deudores / Cuenta corriente</div>
            <div className={styles.ccSub}>
              {deudasAbiertas.length} deuda{deudasAbiertas.length === 1 ? '' : 's'} abierta{deudasAbiertas.length === 1 ? '' : 's'} · Total pendiente: ${totalPendiente.toLocaleString('es-AR')}
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setShowNuevaDeuda(true)}>+ Nueva deuda</Button>
        </div>

        {deudasAbiertas.length === 0 ? (
          <div className={styles.empty}>No hay deudas abiertas. ¡Bien! 🎉</div>
        ) : (
          <div className={styles.list}>
            {deudasAbiertas.map((d) => (
              <Card key={d.id} className={styles.card}>
                <div className={styles.info}>
                  <div className={styles.desc}>{d.cliente?.nombre} — {d.turno?.servicio?.nombre || d.concepto}</div>
                  <div className={styles.meta}>
                    {new Date(d.creadoEn).toLocaleDateString('es-AR')} · Saldo: ${Number(d.saldo).toLocaleString('es-AR')} de ${Number(d.total).toLocaleString('es-AR')}
                  </div>
                  {d.abonos?.length > 0 && (
                    <div className={styles.chips}>
                      {d.abonos.map((a) => (
                        <span key={a.id} className={styles.chip}>
                          Abono ${Number(a.monto).toLocaleString('es-AR')} · {new Date(a.fecha).toLocaleDateString('es-AR')}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className={styles.deudaBtns}>
                  <Button variant="secondary" size="sm" onClick={() => { setAbonarDeuda(d); setShowAbonar(true); }}>Abonar</Button>
                  <Button size="sm" onClick={() => cobrarDeuda(d)}>Cobrar todo</Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <div className={styles.tabs}>
        <button className={`${styles.tab} ${tab === 'cobros' ? styles.tabActive : ''}`} onClick={() => setTab('cobros')}>
          Cobros
        </button>
        <button className={`${styles.tab} ${tab === 'deudores' ? styles.tabActive : ''}`} onClick={() => setTab('deudores')}>
          Deudores ({deudores.length})
        </button>
      </div>

      {loading ? (
        <div className={styles.empty}>Cargando...</div>
      ) : tab === 'deudores' ? (
        deudores.length === 0 ? (
          <div className={styles.empty}>No tenés deudores pendientes. ¡Bien! 🎉</div>
        ) : (
          <div className={styles.list}>
            {deudores.map((t) => (
              <Card key={t.id} className={styles.card}>
                <div className={styles.info}>
                  <div className={styles.desc}>{t.cliente?.nombre} — {t.servicio?.nombre}</div>
                  <div className={styles.meta}>
                    {new Date(t.fecha).toLocaleDateString('es-AR')} · ${Number(t.servicio?.precio || 0).toLocaleString('es-AR')}
                  </div>
                </div>
                <div className={styles.deudaActions}>
                  <Button variant="ghost" size="sm" onClick={() => handleDeuda(t.id, 'CANCELAR_DEUDA')}>✔ Cobrado</Button>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : (
        <>
          {turnosPendientes.length > 0 && (
            <div className={styles.expressSection}>
              <div className={styles.expressTitle}>
                <span className={styles.expressTitleLabel}><Icono nombre="zap" size={16} /> Por cobrar</span>
                <span className={styles.expressCount}>{turnosPendientes.length}</span>
              </div>
              <div className={styles.expressMetodos}>
                <span className={styles.expressMetodosLabel}>Método:</span>
                {METODOS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`${styles.expressMetodoBtn} ${expressMetodo === m ? styles.expressMetodoBtnActive : ''}`}
                    onClick={() => setExpressMetodo(m)}
                  >
                    <Icono nombre={MODO_ICONO[m]} size={14} /> {m}
                  </button>
                ))}
              </div>
              <div className={styles.list}>
                {turnosPendientes.map((t) => (
                  <Card key={t.id} className={styles.expressItem}>
                    <div className={styles.info}>
                      <div className={styles.desc}>{t.cliente?.nombre} — {t.servicio?.nombre}</div>
                      <div className={styles.meta}>
                        {new Date(t.fecha).toLocaleDateString('es-AR')} {new Date(t.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })} · ${Number(t.servicio?.precio || 0).toLocaleString('es-AR')}
                        {t.senia > 0 && ` · Seña: $${Number(t.senia).toLocaleString('es-AR')} → resta $${Math.max(0, (t.servicio?.precio || 0) - t.senia).toLocaleString('es-AR')}`}
                      </div>
                    </div>
                    <div className={styles.expressBtns}>
                      <button className={styles.cobrarBtn} onClick={() => cobrarExpress(t, expressMetodo)} disabled={cobrandoId === t.id}>
                        {cobrandoId === t.id ? '...' : `Cobrar (${expressMetodo})`}
                      </button>
                      <button className={styles.debeBtn} onClick={() => handleDeuda(t.id, 'FALTA_PAGAR')} disabled={cobrandoId === t.id}>
                        Marcar debe
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {pagos.length === 0 ? (
            <div className={styles.empty}>Aún no hay cobros registrados.</div>
          ) : (
            <div className={styles.list}>
              {pagos.map((p) => (
                <Card key={p.id} className={styles.card}>
                  <div className={styles.icon}><Icono nombre="cash" size={24} /></div>
                  <div className={styles.info}>
                    <div className={styles.monto}>${Number(p.monto).toLocaleString('es-AR')}</div>
                    <div className={styles.desc}>
                      {p.turno?.cliente?.nombre} — {p.turno?.servicio?.nombre}
                    </div>
                    <div className={styles.meta}>
                      {new Date(p.fecha).toLocaleDateString('es-AR')} • {p.metodo}
                      {p.propina > 0 && ` • Propina: $${Number(p.propina).toLocaleString('es-AR')}`}
                    </div>
                  </div>
                  <div className={styles.pagoBtns}>
                    <Link href={`/comprobante/${p.id}`} className={styles.comprobanteBtn}><Icono nombre="receipt" size={15} /> Comprobante</Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {showModal && (
        <Modal title="Registrar Cobro" onClose={() => setShowModal(false)}>
          <CobroForm
            turnosPendientes={turnosPendientes}
            onSave={handleSave}
            onCancel={() => setShowModal(false)}
            loading={saving}
          />
        </Modal>
      )}

      {showAbonar && abonarDeuda && (
        <Modal title="Registrar abono" onClose={() => setShowAbonar(false)}>
          <AbonoForm
            deuda={abonarDeuda}
            onSave={abonar}
            onCancel={() => setShowAbonar(false)}
            loading={saving}
          />
        </Modal>
      )}

      {showNuevaDeuda && (
        <Modal title="Nueva deuda" onClose={() => setShowNuevaDeuda(false)}>
          <NuevaDeudaForm
            clientes={clientes}
            onSave={crearDeuda}
            onCancel={() => setShowNuevaDeuda(false)}
            loading={saving}
          />
        </Modal>
      )}
    </div>
  );
}
