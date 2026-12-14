'use client';

import Icono from '@/components/ui/Icono';
import { guardar } from '@/lib/guardar';
import MenuAcciones from '@/components/ui/MenuAcciones';
import { confirmar } from '@/lib/confirmar';
import { useState, useEffect, useCallback } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Cifra from '@/components/ui/Cifra';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import ComboBox from '@/components/ui/ComboBox';
import DatePicker from '@/components/ui/DatePicker';
import styles from './compras.module.css';

const ESTADO_LABEL = { PENDIENTE: 'Pendiente', PARCIAL: 'Parcial', PAGADA: 'Pagada' };

export default function ComprasPage() {
  const [compras, setCompras] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [productos, setProductos] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('compras');
  const [saving, setSaving] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [showCompraModal, setShowCompraModal] = useState(false);
  const [showProveedorModal, setShowProveedorModal] = useState(false);
  const [editingProveedor, setEditingProveedor] = useState(null);
  const [filtroProducto, setFiltroProducto] = useState('');
  const [pagoCompra, setPagoCompra] = useState(null);
  const [montoPago, setMontoPago] = useState('');

  const [formCompra, setFormCompra] = useState({ proveedorId: '', fecha: '', notas: '', items: [], credito: false, vencimiento: '' });
  const [formProveedor, setFormProveedor] = useState({ nombre: '', telefono: '', email: '', notas: '' });

  const showMensaje = (texto) => {
    setMensaje(texto);
    setTimeout(() => setMensaje(''), 2500);
  };

  const fetchData = useCallback(async () => {
    const [cRes, pRes, prRes, mRes] = await Promise.all([
      fetch('/api/compras'),
      fetch('/api/proveedores'),
      fetch('/api/productos'),
      fetch('/api/kardex'),
    ]);
    setCompras(await cRes.json());
    setProveedores(await pRes.json());
    setProductos(await prRes.json());
    setMovimientos(await mRes.json());
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    if (!showCompraModal) {
      setFormCompra({ proveedorId: '', fecha: '', notas: '', items: [], credito: false, vencimiento: '' });
    }
  }, [showCompraModal]);

  useEffect(() => {
    if (!showProveedorModal) {
      setFormProveedor({ nombre: '', telefono: '', email: '', notas: '' });
      setEditingProveedor(null);
    }
  }, [showProveedorModal]);

  const totalCompras = compras.reduce((acc, c) => acc + c.monto, 0);
  const totalPagar = compras.reduce((acc, c) => acc + Number(c.saldo || 0), 0);

  const agregarItem = () => {
    setFormCompra((prev) => ({
      ...prev,
      items: [...prev.items, { productoId: '', cantidad: 1, costoUnitario: 0 }],
    }));
  };

  const quitarItem = (idx) => {
    setFormCompra((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  const actualizarItem = (idx, campo, valor) => {
    setFormCompra((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => {
        if (i !== idx) return it;
        if (campo === 'productoId') {
          const prod = productos.find((p) => p.id === Number(valor));
          return { ...it, productoId: valor, costoUnitario: prod ? prod.precio : it.costoUnitario };
        }
        return { ...it, [campo]: valor };
      }),
    }));
  };

  const totalItems = formCompra.items.reduce((acc, it) => acc + Number(it.cantidad || 0) * Number(it.costoUnitario || 0), 0);

  const handleCompra = async (e) => {
    e.preventDefault();
    if (formCompra.items.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch('/api/compras', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proveedorId: formCompra.proveedorId || null,
          fecha: formCompra.fecha || null,
          notas: formCompra.notas || null,
          credito: formCompra.credito,
          vencimiento: formCompra.vencimiento || null,
          items: formCompra.items.map((it) => ({
            productoId: Number(it.productoId),
            cantidad: Number(it.cantidad),
            costoUnitario: Number(it.costoUnitario),
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'No se pudo registrar la compra');
      showMensaje('Compra registrada');
      await fetchData();
      setShowCompraModal(false);
    } catch (err) {
      showMensaje(err?.message || 'Error al registrar compra');
    } finally {
      setSaving(false);
    }
  };

  const handlePago = async (e) => {
    e.preventDefault();
    const monto = Number(montoPago);
    if (!Number.isFinite(monto) || monto <= 0 || !pagoCompra) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/compras/${pagoCompra.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ monto }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'No se pudo registrar el pago');
      showMensaje('Pago registrado');
      setPagoCompra(null);
      setMontoPago('');
      await fetchData();
    } catch (err) {
      showMensaje(err?.message || 'Error al registrar pago');
    } finally {
      setSaving(false);
    }
  };

  const openPago = (c) => {
    setPagoCompra(c);
    setMontoPago('');
  };

  const handleProveedor = async (e) => {
    e.preventDefault();
    if (!formProveedor.nombre?.trim()) return;
    setSaving(true);
    try {
      const url = editingProveedor ? `/api/proveedores/${editingProveedor.id}` : '/api/proveedores';
      const method = editingProveedor ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formProveedor),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || 'Error al guardar proveedor');
      }
      showMensaje(editingProveedor ? 'Proveedor actualizado' : 'Proveedor creado');
      await fetchData();
      setShowProveedorModal(false);
    } catch (err) {
      showMensaje(err?.message || 'Error al guardar proveedor');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProveedor = async (id) => {
    if (!(await confirmar('¿Eliminar este proveedor?'))) return;
    if (!(await guardar(`/api/proveedores/${id}`, 'DELETE'))) return;
    showMensaje('Proveedor eliminado');
    await fetchData();
  };

  const openEditProveedor = (p) => {
    setEditingProveedor(p);
    setFormProveedor({ nombre: p.nombre, telefono: p.telefono || '', email: p.email || '', notas: p.notas || '' });
    setShowProveedorModal(true);
  };

  useEffect(() => {
    if (filtroProducto) {
      fetch(`/api/kardex?productoId=${filtroProducto}`)
        .then((r) => r.json())
        .then(setMovimientos)
        .catch(() => setMovimientos([]));
    } else {
      fetch('/api/kardex')
        .then((r) => r.json())
        .then(setMovimientos)
        .catch(() => setMovimientos([]));
    }
  }, [filtroProducto]);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Compras"
        subtitle={<Cifra cargando={loading} ancho="16ch">{`${compras.length} compra${compras.length === 1 ? '' : 's'} anotada${compras.length === 1 ? '' : 's'}`}</Cifra>}
        action={<Button onClick={() => setShowCompraModal(true)}><Icono nombre="plus" size={18} /> Anotar compra</Button>}
      />

      {mensaje && <div className={styles.toast}>{mensaje}</div>}

      <div className={styles.tabs}>
        <button className={`${styles.tab} ${tab === 'compras' ? styles.tabActive : ''}`} onClick={() => setTab('compras')}>Compras</button>
        <button className={`${styles.tab} ${tab === 'proveedores' ? styles.tabActive : ''}`} onClick={() => setTab('proveedores')}>Proveedores</button>
        <button className={`${styles.tab} ${tab === 'kardex' ? styles.tabActive : ''}`} onClick={() => setTab('kardex')}>Movimientos de stock</button>
      </div>

      {loading ? (
        <div className={styles.empty}>Cargando...</div>
      ) : tab === 'compras' ? (
        <>
          <div className={styles.totalBar}>
            <span>Total comprado</span>
            <strong>${totalCompras.toLocaleString('es-AR')}</strong>
          </div>
          {totalPagar > 0 && (
            <div className={styles.totalPagarBar}>
              <span>Total por pagar</span>
              <strong>${totalPagar.toLocaleString('es-AR')}</strong>
            </div>
          )}
          {compras.length === 0 ? (
            <div className={styles.empty}>Todavía no registraste ninguna compra.</div>
          ) : (
            <div className={styles.list}>
              {compras.map((c) => (
                <Card key={c.id} className={styles.compraCard}>
                  <div className={styles.compraTop}>
                    <div className={styles.compraLeft}>
                      <div className={styles.compraTitleRow}>
                        <div className={styles.compraProveedor}>{c.proveedor?.nombre || 'Sin proveedor'}</div>
                        <span className={`${styles.estadoChip} ${c.estado === 'PAGADA' ? styles.estadoPagada : styles.estadoPendiente}`}>
                          {ESTADO_LABEL[c.estado] || 'Pagada'}
                        </span>
                      </div>
                      <div className={styles.compraFecha}>{new Date(c.fecha).toLocaleDateString('es-AR')}</div>
                    </div>
                    <div className={styles.compraMonto}>${c.monto.toLocaleString('es-AR')}</div>
                  </div>
                  <div className={styles.compraItems}>
                    {c.items.map((it) => (
                      <span key={it.id} className={styles.compraItem}>
                        {it.cantidad}× {it.nombre} a ${Number(it.costoUnitario).toLocaleString('es-AR')}
                      </span>
                    ))}
                  </div>
                  {Number(c.saldo || 0) > 0 && (
                    <div className={styles.compraMeta}>
                      <span className={styles.saldo}>Saldo: ${Number(c.saldo).toLocaleString('es-AR')}</span>
                      {c.vencimiento && (
                        <span className={styles.vence}>Vence: {new Date(c.vencimiento).toLocaleDateString('es-AR')}</span>
                      )}
                    </div>
                  )}
                  {(c.abonos || []).length > 0 && (
                    <div className={styles.abonoRow}>
                      <span className={styles.abonoTitulo}>Pagos:</span>
                      {c.abonos.map((a) => (
                        <span key={a.id} className={styles.abonoChip}>
                          ${Number(a.monto).toLocaleString('es-AR')} · {new Date(a.fecha).toLocaleDateString('es-AR')}
                        </span>
                      ))}
                    </div>
                  )}
                  {Number(c.saldo || 0) > 0 && (
                    <div className={styles.compraAction}>
                      <Button size="sm" onClick={() => openPago(c)}>Registrar pago</Button>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </>
      ) : tab === 'proveedores' ? (
        <>
          <div style={{ marginBottom: '1rem' }}>
            <Button onClick={() => { setEditingProveedor(null); setShowProveedorModal(true); }}><Icono nombre="plus" size={18} /> Nuevo proveedor</Button>
          </div>
          {proveedores.length === 0 ? (
            <div className={styles.empty}>No hay proveedores registrados.</div>
          ) : (
            <div className={styles.list}>
              {proveedores.map((p) => (
                <Card key={p.id} className={styles.proveedorCard}>
                  <div className={styles.proveedorInfo}>
                    <div className={styles.proveedorNombre}>{p.nombre}</div>
                    <div className={styles.proveedorDetail}>
                      {p.telefono && `${p.telefono} · `}
                      {p.email || ''}
                    </div>
                    <div className={styles.proveedorCount}>{p._count?.compras || 0} {p._count?.compras === 1 ? 'compra' : 'compras'}</div>
                  </div>
                  <div className={styles.proveedorActions}>
                    <MenuAcciones
                      label={`Opciones de ${p.nombre}`}
                      items={[
                        { id: 'editar', label: 'Editar', icono: 'edit', onClick: () => openEditProveedor(p) },
                        { id: 'eliminar', label: 'Eliminar', icono: 'trash', tono: 'danger', onClick: () => handleDeleteProveedor(p.id) },
                      ]}
                    />
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div className={styles.filterBar}>
            <ComboBox
              options={productos.map((p) => ({ id: p.id, nombre: p.nombre, precio: `$${Number(p.precio).toLocaleString('es-AR')}` }))}
              valueKey="id"
              labelKey="nombre"
              secondary="precio"
              placeholder="Todos los productos"
              searchPlaceholder="Buscar producto..."
              onSelect={(v) => setFiltroProducto(String(v))}
              allowClear
            />
          </div>
          {movimientos.length === 0 ? (
            <div className={styles.empty}>Todavía no hay movimientos de stock.</div>
          ) : (
            <div className={styles.list}>
              {movimientos.map((m) => (
                <Card key={m.id} className={styles.movimientoCard}>
                  <div className={`${styles.tipoBadge} ${m.tipo === 'VENTA' ? styles.tipoVenta : m.tipo === 'COMPRA' ? styles.tipoCompra : styles.tipoAjuste}`}>
                    <Icono nombre={m.tipo === 'VENTA' ? 'minus' : m.tipo === 'COMPRA' ? 'plus' : 'edit'} size={18} />
                  </div>
                  <div className={styles.movInfo}>
                    <div className={styles.movProducto}>{m.producto?.nombre || '—'}</div>
                    <div className={styles.movRef}>{m.referencia || '—'}</div>
                  </div>
                  <div className={styles.movRight}>
                    <div className={`${styles.movCantidad} ${m.cantidad < 0 ? styles.movCantidadNeg : styles.movCantidadPos}`}>
                      {m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad}
                    </div>
                    <div className={styles.movStock}>Stock: {m.stockResultante}</div>
                    <div className={styles.movFecha}>{new Date(m.fecha).toLocaleString('es-AR')}</div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {showCompraModal && (
        <Modal title="Anotar compra" size="lg" onClose={() => setShowCompraModal(false)}>
          <form onSubmit={handleCompra} className={styles.form}>
            <div className={styles.label}>Proveedor (opcional)</div>
            <ComboBox
              options={proveedores}
              valueKey="id"
              labelKey="nombre"
              placeholder="Sin proveedor"
              searchPlaceholder="Buscar proveedor..."
              onSelect={(v) => setFormCompra((prev) => ({ ...prev, proveedorId: v }))}
              allowClear
            />
            <DatePicker label="Fecha" value={formCompra.fecha} onSelect={(v) => setFormCompra((prev) => ({ ...prev, fecha: v }))} />
            <div className={styles.creditoRow}>
              <label className={styles.creditoLabel}>
                <input
                  type="checkbox"
                  checked={formCompra.credito}
                  onChange={(e) => setFormCompra((prev) => ({ ...prev, credito: e.target.checked }))}
                />
                La pago después
              </label>
            </div>
            {formCompra.credito && (
              <DatePicker
                label="Vencimiento *"
                name="vencimiento"
                required
                allowClear
                value={formCompra.vencimiento}
                onSelect={(v) => setFormCompra((prev) => ({ ...prev, vencimiento: v }))}
              />
            )}
            <div className={styles.itemsSection}>
              <div className={styles.label}>Ítems de la compra *</div>
              {formCompra.items.map((it, idx) => (
                <div key={idx} className={styles.itemRow}>
                  <ComboBox
                    options={productos.map((p) => ({ id: p.id, nombre: `${p.nombre} (stock: ${p.stock})` }))}
                    valueKey="id"
                    labelKey="nombre"
                    placeholder="Producto..."
                    searchPlaceholder="Buscar producto..."
                    onSelect={(v) => actualizarItem(idx, 'productoId', v)}
                  />
                  <Input
                    type="number"
                    min="1"
                    value={it.cantidad}
                    onChange={(e) => actualizarItem(idx, 'cantidad', e.target.value)}
                  />
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={it.costoUnitario}
                    onChange={(e) => actualizarItem(idx, 'costoUnitario', e.target.value)}
                  />
                  <button type="button" className={styles.itemRemove} onClick={() => quitarItem(idx)}>×</button>
                </div>
              ))}
              <Button type="button" variant="secondary" className={styles.addItemBtn} onClick={agregarItem}>+ Agregar ítem</Button>
            </div>
            {formCompra.items.length > 0 && (
              <div className={styles.totalLine}>
                <span>Total</span>
                <strong>${totalItems.toLocaleString('es-AR')}</strong>
              </div>
            )}
            <Input label="Notas (opcional)" value={formCompra.notas} onChange={(e) => setFormCompra((prev) => ({ ...prev, notas: e.target.value }))} />
            <div className={styles.formActions}>
              <Button type="button" variant="secondary" onClick={() => setShowCompraModal(false)}>Cancelar</Button>
              <Button type="submit" disabled={saving || formCompra.items.length === 0}>{saving ? 'Guardando...' : 'Registrar compra'}</Button>
            </div>
          </form>
        </Modal>
      )}

      {showProveedorModal && (
        <Modal title={editingProveedor ? 'Editar proveedor' : 'Nuevo proveedor'} onClose={() => setShowProveedorModal(false)}>
          <form onSubmit={handleProveedor} className={styles.form}>
            <Input label="Nombre *" value={formProveedor.nombre} onChange={(e) => setFormProveedor((prev) => ({ ...prev, nombre: e.target.value }))} required />
            <Input label="Teléfono" value={formProveedor.telefono} onChange={(e) => setFormProveedor((prev) => ({ ...prev, telefono: e.target.value }))} />
            <Input label="Email" type="email" value={formProveedor.email} onChange={(e) => setFormProveedor((prev) => ({ ...prev, email: e.target.value }))} />
            <Input label="Notas" value={formProveedor.notas} onChange={(e) => setFormProveedor((prev) => ({ ...prev, notas: e.target.value }))} />
            <div className={styles.formActions}>
              <Button type="button" variant="secondary" onClick={() => setShowProveedorModal(false)}>Cancelar</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</Button>
            </div>
          </form>
        </Modal>
      )}

      {pagoCompra && (
        <Modal title="Registrar pago" onClose={() => setPagoCompra(null)}>
          <form onSubmit={handlePago} className={styles.form}>
            <div className={styles.pagoResumen}>
              <span className={styles.pagoResumenLabel}>
                {pagoCompra.proveedor?.nombre || 'Compra sin proveedor'} · {new Date(pagoCompra.fecha).toLocaleDateString('es-AR')}
              </span>
              <strong>Saldo: ${Number(pagoCompra.saldo || 0).toLocaleString('es-AR')}</strong>
            </div>
            <Input
              label="Monto a pagar ($) *"
              name="montoPago"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              max={Number(pagoCompra.saldo || 0)}
              value={montoPago}
              onChange={(e) => setMontoPago(e.target.value)}
              placeholder={String(Number(pagoCompra.saldo || 0))}
              required
              autoFocus
            />
            <div className={styles.pagoRapido}>
              <button type="button" className={styles.chipAccion} onClick={() => setMontoPago(String(Math.round(Number(pagoCompra.saldo || 0) / 2)))}>
                Mitad
              </button>
              <button type="button" className={styles.chipAccion} onClick={() => setMontoPago(String(Number(pagoCompra.saldo || 0)))}>
                Saldo completo
              </button>
            </div>
            <div className={styles.formActions}>
              <Button type="button" variant="secondary" onClick={() => setPagoCompra(null)}>Cancelar</Button>
              <Button type="submit" disabled={saving || !Number(montoPago) || Number(montoPago) <= 0}>
                {saving ? 'Guardando...' : 'Registrar pago'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
