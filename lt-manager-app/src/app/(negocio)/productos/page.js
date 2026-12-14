'use client';

import MenuAcciones from '@/components/ui/MenuAcciones';
import { guardar } from '@/lib/guardar';
import { confirmar } from '@/lib/confirmar';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import Cifra from '@/components/ui/Cifra';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import DatePicker from '@/components/ui/DatePicker';
import Pill from '@/components/ui/Pill';
import Icono from '@/components/ui/Icono';
import { toast } from '@/lib/toast';
import { catalogoPara } from '@/lib/catalogoRubros';
import styles from './productos.module.css';

function ProductoForm({ inicial, onSave, onCancel, loading }) {
  const [form, setForm] = useState(
    inicial
      ? {
          ...inicial,
          vencimiento: inicial.vencimiento ? new Date(inicial.vencimiento).toLocaleDateString('en-CA') : '',
          precioMayorista: Number(inicial.precioMayorista || 0) > 0 ? Number(inicial.precioMayorista) : '',
          unidad: inicial.unidad || 'unidad',
        }
      : { nombre: '', precio: '', stock: '0', stockMinimo: '0', iva: '', vencimiento: '', precioMayorista: '', unidad: 'unidad' }
  );
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className={styles.form}>
      <Input label="Nombre del producto *" name="nombre" value={form.nombre} onChange={handleChange} required />
      <div className={styles.row}>
        <Input label="Precio ($) *" name="precio" type="number" min="0" step="0.01" value={form.precio} onChange={handleChange} required />
        <Input
          label="Precio mayorista ($)"
          name="precioMayorista"
          type="number"
          min="0"
          step="0.01"
          value={form.precioMayorista}
          onChange={handleChange}
          placeholder="0 = no aplica"
          aria-describedby="precio-mayorista-ayuda"
        />
      </div>
      <p className={styles.ayuda} id="precio-mayorista-ayuda">
        El precio mayorista se aplica automáticamente en el POS cuando el cliente elegido es mayorista. Dejalo en 0 si lo vendés siempre a precio normal.
      </p>
      <div className={styles.row}>
        <Input label="Stock actual" name="stock" type="number" min="0" value={form.stock} onChange={handleChange} />
        <Input label="Stock mínimo" name="stockMinimo" type="number" min="0" value={form.stockMinimo} onChange={handleChange} />
      </div>
      <div className={styles.row}>
        <Input label="IVA (%)" name="iva" type="number" min="0" max="100" step="0.01" value={form.iva} onChange={handleChange} placeholder="21" />
        <div className={styles.campoSelect}>
          <label className={styles.selectLabel} htmlFor="unidad">Unidad de venta</label>
          <select id="unidad" name="unidad" className={styles.select} value={form.unidad} onChange={handleChange}>
            <option value="unidad">Unidad</option>
            <option value="kg">Kilogramo (kg)</option>
            <option value="docena">Docena</option>
            <option value="pack">Pack</option>
          </select>
        </div>
      </div>
      <DatePicker label="Vencimiento" value={form.vencimiento} onSelect={(v) => setForm({ ...form, vencimiento: v })} />
      <div className={styles.formActions}>
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={loading}>{loading ? 'Guardando...' : 'Guardar'}</Button>
      </div>
    </form>
  );
}

function ComboForm({ servicios, onSave, onCancel, loading }) {
  const [form, setForm] = useState({ nombre: '', descripcion: '', precio: '', servicios: [] });
  const toggleServicio = (id) => {
    const ids = form.servicios.includes(id) ? form.servicios.filter((s) => s !== id) : [...form.servicios, id];
    setForm({ ...form, servicios: ids });
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className={styles.form}>
      <Input label="Nombre del combo *" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required />
      <Input label="Descripción" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
      <Input label="Precio promocional ($) *" type="number" min="0" step="0.01" value={form.precio} onChange={(e) => setForm({ ...form, precio: e.target.value })} required />
      <div className={styles.label}>Servicios incluidos</div>
      <div className={styles.checkList}>
        {servicios.map((s) => (
          <label key={s.id} className={styles.checkItem}>
            <input type="checkbox" checked={form.servicios.includes(s.id)} onChange={() => toggleServicio(s.id)} />
            <span>{s.nombre} (${Number(s.precio).toLocaleString('es-AR')})</span>
          </label>
        ))}
      </div>
      <div className={styles.formActions}>
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={loading || form.servicios.length === 0}>{loading ? 'Guardando...' : 'Guardar combo'}</Button>
      </div>
    </form>
  );
}

export default function ProductosPage() {
  const router = useRouter();
  const [productos, setProductos] = useState([]);
  const [combos, setCombos] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showCombo, setShowCombo] = useState(false);
  const [showReponer, setShowReponer] = useState(false);
  const [sugerencia, setSugerencia] = useState(null);
const [editing, setEditing] = useState(null);
  const [rubro, setRubro] = useState('BARBERIA');
  const [cargandoCatalogo, setCargandoCatalogo] = useState(false);

  const fetchData = useCallback(async () => {
    const [pRes, cRes, sRes, nRes] = await Promise.all([
      fetch('/api/productos'), fetch('/api/combos'), fetch('/api/servicios'), fetch('/api/negocios/activo'),
    ]);
    setProductos(await pRes.json());
    setCombos(await cRes.json());
    setServicios(await sRes.json());
    try {
      const nD = await nRes.json();
      if (nD.negocio?.rubro) setRubro(nD.negocio.rubro);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleSave = async (form) => {
    setSaving(true);
    const url = editing ? `/api/productos/${editing.id}` : '/api/productos';
    const method = editing ? 'PUT' : 'POST';
    const ok = await guardar(url, method, form);
    setSaving(false);
    if (!ok) return;
    await fetchData();
    setShowModal(false);
    setEditing(null);
  };

  const handleCombo = async (form) => {
    setSaving(true);
    const ok = await guardar('/api/combos', 'POST', form);
    setSaving(false);
    if (!ok) return;
    await fetchData();
    setShowCombo(false);
  };

const handleDelete = async (tipo, id, nombre) => {
    if (!(await confirmar(`¿Eliminar "${nombre}"?`))) return;
    if (await guardar(`/api/${tipo}/${id}`, 'DELETE')) await fetchData();
  };

  const cargarCatalogo = async () => {
    const items = catalogoPara(rubro)?.productos || [];
    if (items.length === 0) {
      toast.info('Todavía no hay catálogo sugerido para este rubro');
      return;
    }
    setCargandoCatalogo(true);
    let ok = 0;
    for (const p of items) {
      try {
        const res = await fetch('/api/productos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(p),
        });
        if (res.ok) ok++;
      } catch {}
    }
    setCargandoCatalogo(false);
    await fetchData();
    if (ok > 0) toast.success(`Cargamos ${ok} producto${ok !== 1 ? 's' : ''} sugerido${ok !== 1 ? 's' : ''}`);
    else toast.error('No se pudo cargar el catálogo');
  };

  const stockBajos = productos.filter((p) => p.stockBajo);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Productos"
        subtitle={<Cifra cargando={loading} ancho="20ch">{`${productos.length} producto${productos.length !== 1 ? 's' : ''} · ${combos.length} combo${combos.length !== 1 ? 's' : ''}`}</Cifra>}
        action={
          <div className={styles.headerActions}>
            {stockBajos.length > 0 && (
              <Button
                variant="secondary"
                onClick={async () => {
                  setShowReponer(true);
                  setSugerencia(null);
                  try {
                    const res = await fetch('/api/compras/sugerida');
                    const data = await res.json();
                    setSugerencia(res.ok ? data : { items: [], total: 0 });
                  } catch {
                    setSugerencia({ items: [], total: 0 });
                  }
                }}
              >
                <Icono nombre="alert" size={16} /> Reponer
              </Button>
            )}
            <Button variant="secondary" onClick={() => setShowCombo(true)}><Icono nombre="gift" size={18} /> Nuevo combo</Button>
            <Button onClick={() => { setEditing(null); setShowModal(true); }}><Icono nombre="plus" size={18} /> Nuevo producto</Button>
          </div>
        }
      />

      {stockBajos.length > 0 && (
<div className={styles.alerta}>
          <Icono nombre="alert" size={16} />
          {stockBajos.length} producto{stockBajos.length !== 1 ? 's' : ''} por reponer: {stockBajos.map((p) => p.nombre).join(', ')}
        </div>
      )}

      {loading ? (
        <div className={styles.empty}>Cargando...</div>
      ) : (
        <>
<div className={styles.sectionTitle}>Productos</div>
          {productos.length === 0 ? (
            <div className={styles.empty}>
              No hay productos registrados.
              {catalogoPara(rubro)?.productos?.length > 0 && (
                <div className={styles.emptyAccion}>
                  <Button variant="secondary" onClick={cargarCatalogo} disabled={cargandoCatalogo}>
                    <Icono nombre="sparkles" size={16} /> {cargandoCatalogo ? 'Cargando...' : 'Cargar catálogo sugerido'}
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className={styles.grid}>
              {productos.map((p) => (
                <Card key={p.id} className={styles.productoCard}>
<div className={styles.productoInfo}>
                    <div className={styles.productoNombre}>{p.nombre}</div>
                    <div className={styles.detalle}>
                    {p.unidad && p.unidad !== 'unidad' && (
                      <Pill tone="neutral" className={styles.stockPill}>Venta por {p.unidad}</Pill>
                    )}
<Pill tone={p.stockBajo ? 'red' : 'neutral'} className={styles.stockPill}>
                      {p.stock <= 0 ? 'Sin stock' : `${p.stock === 1 ? 'Queda' : 'Quedan'} ${p.stock}`}
                    </Pill>
                    {p.vencimiento && (
                      <Pill tone={p.vencido ? 'red' : p.diasParaVencer <= 30 ? 'yellow' : 'neutral'} className={styles.stockPill}>
                        Vence {new Date(p.vencimiento).toLocaleDateString('es-AR', { day: '2-digit', month: 'short' })}
                        {p.vencido ? ' · vencido' : p.diasParaVencer <= 30 ? ` · ${p.diasParaVencer} día${p.diasParaVencer !== 1 ? 's' : ''}` : ''}
                      </Pill>
                    )}
                    {Number(p.iva) > 0 && (
                      <Pill tone="accent" className={styles.stockPill}>IVA {Number(p.iva)}%</Pill>
                    )}
                    </div>
                  </div>
                  <div className={styles.productoPrecio}>
                    ${Number(p.precio).toLocaleString('es-AR')}
                    {Number(p.precioMayorista) > 0 && (
                      <span className={styles.precioMayorista}>
                        mayorista ${Number(p.precioMayorista).toLocaleString('es-AR')}
                      </span>
                    )}
                  </div>
                  <div className={styles.productoActions}>
                    <MenuAcciones
                      label={`Opciones de ${p.nombre}`}
                      items={[
                        { id: 'editar', label: 'Editar', icono: 'edit', onClick: () => { setEditing(p); setShowModal(true); } },
                        { id: 'eliminar', label: 'Eliminar', icono: 'trash', tono: 'danger', onClick: () => handleDelete('productos', p.id, p.nombre) },
                      ]}
                    />
                  </div>
                </Card>
              ))}
            </div>
          )}

          <div className={styles.sectionTitle} style={{ marginTop: '1.5rem' }}>Combos</div>
          {combos.length === 0 ? (
            <div className={styles.empty}>No hay combos. Creá uno para agrupar servicios con precio promocional.</div>
          ) : (
            <div className={styles.grid}>
              {combos.map((c) => (
                <Card key={c.id} className={styles.productoCard}>
                  <div className={styles.productoInfo}>
                    <div className={styles.productoNombre}>{c.nombre}</div>
                    <div className={styles.comboServicios}>{c.servicios.map((s) => s.nombre).join(' + ')}</div>
                  </div>
                  <div className={styles.productoPrecio}>${Number(c.precio).toLocaleString('es-AR')}</div>
                  <div className={styles.productoActions}>
                    <MenuAcciones
                      label={`Opciones de ${c.nombre}`}
                      items={[{ id: 'eliminar', label: 'Eliminar', icono: 'trash', tono: 'danger', onClick: () => handleDelete('combos', c.id, c.nombre) }]}
                    />
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {showModal && (
        <Modal title={editing ? 'Editar producto' : 'Nuevo producto'} onClose={() => setShowModal(false)}>
          <ProductoForm inicial={editing} onSave={handleSave} onCancel={() => setShowModal(false)} loading={saving} />
        </Modal>
      )}

      {showCombo && (
        <Modal title="Nuevo combo" onClose={() => setShowCombo(false)}>
          <ComboForm servicios={servicios} onSave={handleCombo} onCancel={() => setShowCombo(false)} loading={saving} />
        </Modal>
      )}

      {showReponer && (
        <Modal title="Reponer stock" onClose={() => setShowReponer(false)}>
          {sugerencia === null ? (
            <p className={styles.empty}>Calculando...</p>
          ) : sugerencia.items.length === 0 ? (
            <p className={styles.empty}>No hay productos por reponer.</p>
          ) : (
            <>
              <ul className={styles.reponerLista}>
                {sugerencia.items.map((i) => (
                  <li key={i.productoId}>
                    <span className={styles.reponerNombre}>{i.nombre}</span>
                    <span className={styles.reponerStock}>
                      {i.stock} → {i.stock + i.cantidad}
                    </span>
                    <strong>{i.cantidad} u</strong>
                  </li>
                ))}
              </ul>
              <p className={styles.reponerTotal}>
                Costo estimado: ${Number(sugerencia.costoEstimado || 0).toLocaleString('es-AR')}
              </p>
              <div className={styles.headerActions}>
                <Button variant="ghost" onClick={() => setShowReponer(false)}>Cerrar</Button>
                <Button onClick={() => { setShowReponer(false); router.push('/compras'); }}>
                  Ir a Compras
                </Button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}


