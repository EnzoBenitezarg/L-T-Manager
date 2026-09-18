'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Icono from '@/components/ui/Icono';
import Skeleton from '@/components/ui/Skeleton';
import EmptyState from '@/components/ui/EmptyState';
import { toast } from '@/lib/toast';
import { formatearMonto, METODO_NOMBRE } from '@/lib/formato';
import { diaLegible, horaCorta } from '@/lib/fecha';
import { esRubroRetail } from '@/lib/navegacion';
import styles from './ventas.module.css';

const METODOS = ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA'];
const METODO_ICONO = { EFECTIVO: 'cash', TARJETA: 'card', TRANSFERENCIA: 'bank' };

function MetodoBar({ value, onChange, etiqueta = 'Cobrar con' }) {
  return (
    <div className={styles.metodoBar}>
      <span className={styles.metodoLabel}>{etiqueta}</span>
      <div className={styles.metodoBotones} role="group" aria-label={etiqueta}>
        {METODOS.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={value === m}
            className={`${styles.metodoBtn} ${value === m ? styles.metodoBtnActivo : ''}`}
            onClick={() => onChange(m)}
          >
            <Icono nombre={METODO_ICONO[m]} size={15} />
            {METODO_NOMBRE[m]}
          </button>
        ))}
      </div>
    </div>
  );
}

function FilasEsqueleto({ filas = 5 }) {
  return (
    <ul className={styles.lista} aria-hidden="true">
      {Array.from({ length: filas }).map((_, i) => (
        <li key={i} className={`${styles.fila} ${styles.filaEsqueleto}`}>
          <Skeleton width="36px" height="36px" radius="var(--r-full)" />
          <div className={styles.filaTexto}>
            <Skeleton width="190px" height="16px" />
            <div style={{ marginTop: 'var(--sp-2)' }}>
              <Skeleton width="120px" height="13px" />
            </div>
          </div>
          <Skeleton width="80px" height="20px" />
        </li>
      ))}
    </ul>
  );
}

export default function VentasPage() {
  const [productos, setProductos] = useState([]);
  const [combos, setCombos] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [pagos, setPagos] = useState([]);
  const [turnosSinCobrar, setTurnosSinCobrar] = useState([]);
  const [rubro, setRubro] = useState('BARBERIA');
  const [modulosActivos, setModulosActivos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('historial');
  const [tabInicial, setTabInicial] = useState(false);
  const [metodo, setMetodo] = useState('EFECTIVO');
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cobrandoId, setCobrandoId] = useState(null);
  const [productoRapidoId, setProductoRapidoId] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [carrito, setCarrito] = useState([]);
  const [metodoCarrito, setMetodoCarrito] = useState('EFECTIVO');

  const usaTurnos = !esRubroRetail(rubro);
  const tieneProductos = modulosActivos.includes('productos');

  const fetchData = useCallback(async () => {
    const [pRes, vRes, cRes, tRes, nRes, cbRes] = await Promise.all([
      fetch('/api/productos'),
      fetch('/api/ventas'),
      fetch('/api/cobros'),
      fetch('/api/turnos'),
      fetch('/api/negocios/activo'),
      fetch('/api/combos'),
    ]);
    const productosData = await pRes.json().catch(() => []);
    const ventasData = await vRes.json().catch(() => []);
    const pagosData = await cRes.json().catch(() => []);
    const turnosData = await tRes.json().catch(() => []);
    const combosData = await cbRes.json().catch(() => []);
    setProductos(Array.isArray(productosData) ? productosData : []);
    setVentas(Array.isArray(ventasData) ? ventasData : []);
    setPagos(Array.isArray(pagosData) ? pagosData : []);
    setCombos(Array.isArray(combosData) ? combosData : []);
    const turnos = Array.isArray(turnosData) ? turnosData : [];
    setTurnosSinCobrar(
      turnos.filter((t) => !t.pago && (t.estado === 'PENDIENTE' || t.estado === 'COMPLETADO'))
    );
    try {
      const negocioData = await nRes.json();
      if (negocioData.negocio?.rubro) setRubro(negocioData.negocio.rubro);
      if (Array.isArray(negocioData.negocio?.modulos)) setModulosActivos(negocioData.negocio.modulos);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const productoRapido = productos.find((p) => p.id === Number(productoRapidoId));
  const totalRapido = productoRapido ? productoRapido.precio * cantidad : 0;

  const totalCarrito = carrito.reduce((acc, i) => acc + i.cantidad * Number(i.precio), 0);

  const idsSegmentos = useMemo(() => {
    const lista = [];
    if (tieneProductos) lista.push('productos');
    if (combos.length > 0) lista.push('combos');
    lista.push('historial');
    return lista;
  }, [tieneProductos, combos.length]);

  useEffect(() => {
    if (loading || tabInicial) return;
    setTab(idsSegmentos.includes('productos') ? 'productos' : idsSegmentos[0]);
    setTabInicial(true);
  }, [loading, tabInicial, idsSegmentos]);

  const historial = useMemo(
    () =>
      [
        ...pagos.map((p) => ({
          key: `c-${p.id}`,
          pagoId: p.id,
          fecha: p.fecha,
          tipo: 'turno',
          titulo: p.turno?.cliente?.nombre || 'Cobro de turno',
          sub: p.turno?.servicio?.nombre || '',
          detalle: `${METODO_NOMBRE[p.metodo] || p.metodo}${
            Number(p.propina) > 0 ? ` · Propina ${formatearMonto(p.propina)}` : ''
          }`,
          monto: Number(p.monto) || 0,
        })),
        ...ventas.map((v) => ({
          key: `v-${v.id}`,
          pagoId: null,
          fecha: v.fecha,
          tipo: 'producto',
          titulo: v.items.map((i) => `${i.cantidad}× ${i.nombre}`).join(' · '),
          sub: 'Venta de productos',
          detalle: METODO_NOMBRE[v.metodo] || v.metodo,
          monto: v.items.reduce((acc, i) => acc + i.cantidad * Number(i.precio), 0),
        })),
      ].sort((a, b) => new Date(b.fecha) - new Date(a.fecha)),
    [pagos, ventas]
  );

  const hoy = new Date().toDateString();
  const ventasHoy = ventas.filter((v) => new Date(v.fecha).toDateString() === hoy);
  const pagosHoy = pagos.filter((p) => new Date(p.fecha).toDateString() === hoy);
  const vendidoHoy = ventasHoy.reduce(
    (acc, v) => acc + v.items.reduce((a, i) => a + i.cantidad * Number(i.precio), 0),
    0
  );
  const cobradoHoy = pagosHoy.reduce((acc, p) => acc + Number(p.monto || 0), 0);
  const stockBajo = productos.filter((p) => p.stock <= 3);
  const totalHistorial = historial.reduce((acc, h) => acc + h.monto, 0);
  const totalPorCobrar = turnosSinCobrar.reduce(
    (acc, t) => acc + Math.max(0, (t.servicio?.precio || 0) - (t.senia || 0)),
    0
  );

  const kpis = [
    {
      label: 'Vendido hoy',
      valor: formatearMonto(vendidoHoy),
      sub:
        ventasHoy.length === 0
          ? 'Sin ventas de productos hoy'
          : `${ventasHoy.length} venta${ventasHoy.length === 1 ? '' : 's'} de productos`,
      tono: vendidoHoy > 0 ? 'ok' : '',
    },
    {
      label: 'Cobrado hoy',
      valor: formatearMonto(cobradoHoy),
      sub:
        pagosHoy.length === 0
          ? 'Sin cobros de turnos hoy'
          : `${pagosHoy.length} turno${pagosHoy.length === 1 ? '' : 's'} cobrado${
              pagosHoy.length === 1 ? '' : 's'
            }`,
      tono: '',
    },
  ];
  if (tieneProductos) {
    kpis.push({
      label: 'Stock bajo',
      valor: String(stockBajo.length),
      sub:
        stockBajo.length === 0
          ? 'Todo con stock suficiente'
          : `${stockBajo.length === 1 ? 'Queda' : 'Quedan'} 3 o menos unidades`,
      tono: stockBajo.length > 0 ? 'aviso' : '',
    });
  }

  const addProducto = (p) => {
    setCarrito((prev) => {
      const existente = prev.find((i) => i.productoId === p.id);
      const yaEnCarrito = existente?.cantidad || 0;
      if (yaEnCarrito >= p.stock) return prev;
      if (existente) {
        return prev.map((i) =>
          i.productoId === p.id ? { ...i, cantidad: i.cantidad + 1 } : i
        );
      }
      return [...prev, { productoId: p.id, cantidad: 1, precio: p.precio, nombre: p.nombre }];
    });
  };

  const quitarProducto = (productoId) => {
    setCarrito((prev) => prev.filter((i) => i.productoId !== productoId));
  };

  const cerrarModal = () => {
    setShowModal(false);
    setCarrito([]);
  };

  const venderRapido = async () => {
    if (!productoRapido) return;
    setSaving(true);
    try {
      const res = await fetch('/api/ventas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [{ productoId: productoRapido.id, cantidad }],
          metodo,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'No se pudo registrar la venta');
      toast.success(`Vendido: ${cantidad}× ${productoRapido.nombre} por ${formatearMonto(totalRapido)}.`);
      await fetchData();
      setProductoRapidoId('');
      setCantidad(1);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const venderCarrito = async () => {
    if (carrito.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch('/api/ventas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: carrito, metodo: metodoCarrito }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'No se pudo registrar la venta');
      toast.success(`Venta registrada por ${formatearMonto(totalCarrito)}.`);
      await fetchData();
      setCarrito([]);
      setShowModal(false);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const venderCombo = async (combo) => {
    setCobrandoId(combo.id);
    try {
      const res = await fetch('/api/ventas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo: 'COMBO', comboId: combo.id, metodo }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'No se pudo registrar la venta');
      toast.success(`Combo vendido: ${combo.nombre} por ${formatearMonto(combo.precio)}.`);
      await fetchData();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setCobrandoId(null);
    }
  };

  const segmentos = [
    ...(tieneProductos
      ? [{ id: 'productos', label: 'Productos', count: productos.length }]
      : []),
    ...(combos.length > 0 ? [{ id: 'combos', label: 'Combos', count: combos.length }] : []),
    { id: 'historial', label: 'Historial', count: historial.length },
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        title="Ventas"
        subtitle="Vendé productos y combos del mostrador; el stock y el historial se actualizan solos."
        action={
          tieneProductos ? (
            <Button onClick={() => setShowModal(true)}>Venta con carrito</Button>
          ) : null
        }
      />

      {usaTurnos && turnosSinCobrar.length > 0 && (
        <div className={styles.aviso}>
          <span className={styles.avisoIcono}>
            <Icono nombre="clock" size={18} />
          </span>
          <div className={styles.avisoTexto}>
            <span className={styles.avisoTitulo}>
              {turnosSinCobrar.length} turno{turnosSinCobrar.length === 1 ? '' : 's'} sin cobrar
            </span>
            <span className={styles.avisoSub}>
              {formatearMonto(totalPorCobrar)} esperando cobro
            </span>
          </div>
          <Link href="/cobros" className={styles.avisoLink}>
            Cobrar en Cobros
          </Link>
        </div>
      )}

      {loading ? (
        <div className={styles.kpis} aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className={styles.kpi}>
              <Skeleton width="90px" height="13px" />
              <div style={{ marginTop: 'var(--sp-2)' }}>
                <Skeleton width="120px" height="26px" />
              </div>
              <div style={{ marginTop: 'var(--sp-2)' }}>
                <Skeleton width="110px" height="12px" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.kpis}>
          {kpis.map((k) => (
            <div key={k.label} className={styles.kpi}>
              <span className={styles.kpiLabel}>{k.label}</span>
              <span
                className={`${styles.kpiValor} ${
                  k.tono === 'ok' ? styles.kpiValorOk : k.tono === 'aviso' ? styles.kpiValorAviso : ''
                }`}
              >
                {k.valor}
              </span>
              <span className={styles.kpiSub}>{k.sub}</span>
            </div>
          ))}
        </div>
      )}

      <div className={styles.segmentos} role="group" aria-label="Secciones de Ventas">
        {segmentos.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={tab === s.id}
            className={`${styles.segmento} ${tab === s.id ? styles.segmentoActivo : ''}`}
            onClick={() => setTab(s.id)}
          >
            {s.label}
            <span className={styles.segmentoCount}>{s.count}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <FilasEsqueleto />
      ) : (
        <>
          {tab !== 'historial' && <MetodoBar value={metodo} onChange={setMetodo} />}

          {tab === 'productos' && (
            <div>
              {productos.length === 0 ? (
                <div className={styles.vacio}>
                  <EmptyState
                    icono="package"
                    titulo="Todavía no cargaste productos"
                    detalle="Agregalos en Productos para venderlos desde acá, con el stock descontándose solo."
                  >
                    <Link href="/productos" className={styles.enlace}>
                      Ir a Productos
                    </Link>
                  </EmptyState>
                </div>
              ) : (
                <div className={styles.ventaRapida}>
                  <div className={styles.campo}>
                    <label className={styles.label} htmlFor="productoRapido">
                      Producto
                    </label>
                    <select
                      id="productoRapido"
                      className={styles.select}
                      value={productoRapidoId}
                      onChange={(e) => {
                        setProductoRapidoId(e.target.value);
                        setCantidad(1);
                      }}
                    >
                      <option value="">Elegir producto...</option>
                      {productos.map((p) => (
                        <option key={p.id} value={p.id} disabled={p.stock === 0}>
                          {p.nombre} · {formatearMonto(p.precio)} (stock {p.stock})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.campo}>
                    <span className={styles.label}>Cantidad</span>
                    <div className={styles.qty}>
                      <button
                        type="button"
                        className={styles.qtyBtn}
                        onClick={() => setCantidad((c) => Math.max(1, c - 1))}
                        disabled={!productoRapido || saving}
                        aria-label="Quitar una unidad"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max={productoRapido?.stock ?? 1}
                        value={cantidad}
                        onChange={(e) => {
                          const pedido = Number(e.target.value);
                          const tope = productoRapido?.stock ?? 1;
                          setCantidad(
                            Number.isNaN(pedido) ? 1 : Math.min(Math.max(1, pedido), Math.max(1, tope))
                          );
                        }}
                        className={styles.qtyInput}
                        disabled={!productoRapido || saving}
                        aria-label="Cantidad a vender"
                      />
                      <button
                        type="button"
                        className={styles.qtyBtn}
                        onClick={() => setCantidad((c) => Math.min(productoRapido?.stock ?? c, c + 1))}
                        disabled={!productoRapido || saving}
                        aria-label="Agregar una unidad"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className={styles.ventaTotal}>
                    <span className={styles.ventaTotalLabel}>Total</span>
                    <span className={styles.ventaTotalValor}>{formatearMonto(totalRapido)}</span>
                    <span className={styles.ventaTotalNota}>
                      {productoRapido
                        ? `${cantidad} × ${productoRapido.nombre} · stock ${productoRapido.stock} → ${Math.max(0, productoRapido.stock - cantidad)}`
                        : 'Elegí un producto para ver el total'}
                    </span>
                  </div>

                  <Button onClick={venderRapido} disabled={!productoRapido || saving}>
                    {saving ? (
                      'Registrando...'
                    ) : (
                      <>
                        Vender
                        <span className={styles.btnMetodo}> · {METODO_NOMBRE[metodo]}</span>
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>
          )}

          {tab === 'combos' && (
            <div>
              <ul className={styles.lista}>
                <li className={styles.listaResumen}>
                  {combos.length} combo{combos.length === 1 ? '' : 's'} · precio promocional
                </li>
                {combos.map((c) => (
                  <li key={c.id} className={styles.fila}>
                    <span className={styles.filaTile}>
                      <Icono nombre="gift" size={18} />
                    </span>
                    <div className={styles.filaTexto}>
                      <span className={styles.filaNombre}>{c.nombre}</span>
                      <span className={styles.filaSub}>
                        {c.servicios.map((s) => s.nombre).join(' + ')}
                      </span>
                    </div>
                    <div className={styles.filaMonto}>
                      <span className={styles.montoValor}>{formatearMonto(c.precio)}</span>
                    </div>
                    <div className={styles.filaAcciones}>
                      <Button size="sm" onClick={() => venderCombo(c)} disabled={cobrandoId === c.id}>
                        {cobrandoId === c.id ? 'Vendiendo...' : 'Vender'}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === 'historial' && (
            <div>
              {historial.length === 0 ? (
                <div className={styles.vacio}>
                  <EmptyState
                    icono="receipt"
                    titulo="Todavía no hay movimientos"
                    detalle="Los cobros de turnos y las ventas de productos van a aparecer acá, ordenados por fecha."
                  />
                </div>
              ) : (
                <ul className={styles.lista}>
                  <li className={styles.listaResumen}>
                    {historial.length} movimiento{historial.length === 1 ? '' : 's'} ·{' '}
                    {formatearMonto(totalHistorial)} registrados
                  </li>
                  {historial.map((m) => (
                    <li key={m.key} className={styles.fila}>
                      <span className={styles.filaTile}>
                        <Icono nombre={m.tipo === 'turno' ? 'scissors' : 'package'} size={18} />
                      </span>
                      <div className={styles.filaTexto}>
                        <span className={`${styles.filaNombre} ${styles.nombreLargo}`}>
                          {m.titulo}
                        </span>
                        {m.sub && <span className={styles.filaSub}>{m.sub}</span>}
                        <span className={styles.filaMeta}>
                          {diaLegible(m.fecha)} {horaCorta(m.fecha)} · {m.detalle}
                        </span>
                      </div>
                      <div className={styles.filaMonto}>
                        <span className={styles.montoValor}>{formatearMonto(m.monto)}</span>
                      </div>
                      <div className={styles.filaAcciones}>
                        {m.pagoId && (
                          <Link href={`/comprobante/${m.pagoId}`} className={styles.comprobante}>
                            <Icono nombre="receipt" size={16} />
                            <span className={styles.comprobanteTexto}>Comprobante</span>
                          </Link>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}

      {showModal && (
        <Modal title="Venta con carrito" size="lg" onClose={cerrarModal}>
          <div className={styles.venta}>
            <div className={styles.catalogo}>
              {productos.length === 0 ? (
                <EmptyState
                  icono="package"
                  titulo="No hay productos cargados"
                  detalle="Agregalos desde la sección Productos para venderlos acá."
                />
              ) : (
                productos.map((p) => {
                  const enCarrito = carrito.find((i) => i.productoId === p.id)?.cantidad || 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={styles.catItem}
                      onClick={() => addProducto(p)}
                      disabled={p.stock === 0 || enCarrito >= p.stock}
                    >
                      <span className={styles.catNombre}>{p.nombre}</span>
                      <span className={styles.catMeta}>
                        {formatearMonto(p.precio)} · stock {p.stock}
                      </span>
                      <span className={styles.catAgregar}>
                        <Icono nombre="plus" size={16} />
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className={styles.carrito}>
              <div className={styles.carritoHead}>
                <span className={styles.carritoTitulo}>Carrito</span>
                {carrito.length > 0 && (
                  <button type="button" className={styles.carritoLimpiar} onClick={() => setCarrito([])}>
                    Vaciar
                  </button>
                )}
              </div>

              {carrito.length === 0 ? (
                <p className={styles.carritoVacio}>Tocá un producto para agregarlo.</p>
              ) : (
                <ul className={styles.carritoLista}>
                  {carrito.map((i) => (
                    <li key={i.productoId} className={styles.carritoItem}>
                      <span className={styles.carritoCantidad}>{i.cantidad}×</span>
                      <span className={styles.carritoNombre}>{i.nombre}</span>
                      <span className={styles.carritoPrecio}>
                        {formatearMonto(i.cantidad * Number(i.precio))}
                      </span>
                      <button
                        type="button"
                        className={styles.carritoQuitar}
                        onClick={() => quitarProducto(i.productoId)}
                        aria-label={`Quitar ${i.nombre}`}
                      >
                        <Icono nombre="trash" size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className={styles.carritoTotal}>
                <span>Total</span>
                <span className={styles.montoValor}>{formatearMonto(totalCarrito)}</span>
              </div>

              <MetodoBar value={metodoCarrito} onChange={setMetodoCarrito} />

              <Button onClick={venderCarrito} disabled={carrito.length === 0 || saving}>
                {saving ? 'Registrando...' : `Registrar venta · ${formatearMonto(totalCarrito)}`}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
