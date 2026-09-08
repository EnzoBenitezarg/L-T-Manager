'use client';

import { useState, useEffect, useCallback } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import SelectBusqueda from '@/components/ui/SelectBusqueda';
import styles from './compras.module.css';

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

  const [formCompra, setFormCompra] = useState({ proveedorId: '', fecha: '', notas: '', items: [] });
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
      setFormCompra({ proveedorId: '', fecha: '', notas: '', items: [] });
    }
  }, [showCompraModal]);

  useEffect(() => {
    if (!showProveedorModal) {
      setFormProveedor({ nombre: '', telefono: '', email: '', notas: '' });
      setEditingProveedor(null);
    }
  }, [showProveedorModal]);

  const totalCompras = compras.reduce((acc, c) => acc + c.monto, 0);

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
    if (!confirm('¿Eliminar proveedor?')) return;
    await fetch(`/api/proveedores/${id}`, { method: 'DELETE' });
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
        title="Compras y Stock"
        subtitle={`${totalCompras.toLocaleString('es-AR')} en compras · ${proveedores.length} proveedores · ${movimientos.length} movimientos`}
        action={<Button onClick={() => setShowCompraModal(true)}>+ Registrar compra</Button>}
      />

      {mensaje && <div className={styles.toast}>{mensaje}</div>}

      <div className={styles.tabs}>
        <button className={`${styles.tab} ${tab === 'compras' ? styles.tabActive : ''}`} onClick={() => setTab('compras')}>Compras</button>
        <button className={`${styles.tab} ${tab === 'proveedores' ? styles.tabActive : ''}`} onClick={() => setTab('proveedores')}>Proveedores</button>
        <button className={`${styles.tab} ${tab === 'kardex' ? styles.tabActive : ''}`} onClick={() => setTab('kardex')}>Kardex</button>
      </div>

      {loading ? (
        <div className={styles.empty}>Cargando...</div>
      ) : tab === 'compras' ? (
        <>
          <div className={styles.totalBar}>
            <span>Total en compras ({compras.length})</span>
            <strong>${totalCompras.toLocaleString('es-AR')}</strong>
          </div>
          {compras.length === 0 ? (
            <div className={styles.empty}>Todavía no registraste ninguna compra.</div>
          ) : (
            <div className={styles.list}>
              {compras.map((c) => (
                <Card key={c.id} className={styles.compraCard}>
                  <div className={styles.compraTop}>
                    <div className={styles.compraLeft}>
                      <div className={styles.compraProveedor}>{c.proveedor?.nombre || 'Sin proveedor'}</div>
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
                </Card>
              ))}
            </div>
          )}
        </>
      ) : tab === 'proveedores' ? (
        <>
          <div style={{ marginBottom: '1rem' }}>
            <Button onClick={() => { setEditingProveedor(null); setShowProveedorModal(true); }}>+ Nuevo proveedor</Button>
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
                    <div className={styles.proveedorCount}>{p._count?.compras || 0} compras</div>
                  </div>
                  <div className={styles.proveedorActions}>
                    <Button variant="ghost" size="sm" onClick={() => openEditProveedor(p)}>Editar</Button>
                    <Button variant="ghostRed" size="sm" onClick={() => handleDeleteProveedor(p.id)}>Eliminar</Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div className={styles.filterBar}>
            <SelectBusqueda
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
                    {m.tipo === 'VENTA' ? '↓' : m.tipo === 'COMPRA' ? '↑' : '¤'}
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
        <Modal title="Registrar compra" size="lg" onClose={() => setShowCompraModal(false)}>
          <form onSubmit={handleCompra} className={styles.form}>
            <div className={styles.label}>Proveedor (opcional)</div>
            <SelectBusqueda
              options={proveedores}
              valueKey="id"
              labelKey="nombre"
              placeholder="Sin proveedor"
              searchPlaceholder="Buscar proveedor..."
              onSelect={(v) => setFormCompra((prev) => ({ ...prev, proveedorId: v }))}
              allowClear
            />
            <Input label="Fecha" type="date" value={formCompra.fecha} onChange={(e) => setFormCompra((prev) => ({ ...prev, fecha: e.target.value }))} />
            <div className={styles.itemsSection}>
              <div className={styles.label}>Ítems de la compra *</div>
              {formCompra.items.map((it, idx) => (
                <div key={idx} className={styles.itemRow}>
                  <SelectBusqueda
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
    </div>
  );
}
