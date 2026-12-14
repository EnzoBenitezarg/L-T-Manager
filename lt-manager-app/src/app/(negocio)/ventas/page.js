'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Icono from '@/components/ui/Icono';
import Pill from '@/components/ui/Pill';
import Input from '@/components/ui/Input';
import Skeleton from '@/components/ui/Skeleton';
import EmptyState from '@/components/ui/EmptyState';
import { toast } from '@/lib/toast';
import { formatearMonto, METODO_NOMBRE } from '@/lib/formato';
import { diaLegible, horaCorta } from '@/lib/fecha';
import { margenBruto } from '@/lib/reportes';
import { esRubroRetail } from '@/lib/navegacion';
import BuscadorCliente from './BuscadorCliente';
import TiquetImprimir from './TiquetImprimir';
import styles from './ventas.module.css';

const METODOS = ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA'];
const METODO_ICONO = { EFECTIVO: 'cash', TARJETA: 'card', TRANSFERENCIA: 'bank' };
const ULTIMA_VENTA_KEY = 'lt_ultima_venta';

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
  const [miembros, setMiembros] = useState([]);
  const [rubro, setRubro] = useState('BARBERIA');
  const [modulosActivos, setModulosActivos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('historial');
  const [tabInicial, setTabInicial] = useState(false);
  const [metodo, setMetodo] = useState('EFECTIVO');
  const [saving, setSaving] = useState(false);
  const [cobrandoId, setCobrandoId] = useState(null);
  const [carrito, setCarrito] = useState([]);
  const [vendedorCarritoId, setVendedorCarritoId] = useState('');
  const [recibido, setRecibido] = useState('');
  const [ultimaVenta, setUltimaVenta] = useState([]);
  const [ventaAAnular, setVentaAAnular] = useState(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState('');
  const [anulando, setAnulando] = useState(false);
  const [clientes, setClientes] = useState([]);
  const [clienteSeleccionado, setClienteSeleccionado] = useState(null);
  const [filtroCatalogo, setFiltroCatalogo] = useState('');
  const [negocioNombre, setNegocioNombre] = useState('');
  const [tiquetCarrito, setTiquetCarrito] = useState(false);
  const [tiquetVenta, setTiquetVenta] = useState(null);

  const usaTurnos = !esRubroRetail(rubro);
  const tieneProductos = modulosActivos.includes('productos');
  const vendedores = miembros.filter((m) => m.activo);

  const fetchData = useCallback(async () => {
    const [pRes, vRes, cRes, tRes, nRes, cbRes, mRes, clRes] = await Promise.all([
      fetch('/api/productos'),
      fetch('/api/ventas'),
      fetch('/api/cobros'),
      fetch('/api/turnos'),
      fetch('/api/negocios/activo'),
      fetch('/api/combos'),
      fetch('/api/miembros'),
      fetch('/api/clientes'),
    ]);
    const productosData = await pRes.json().catch(() => []);
    const ventasData = await vRes.json().catch(() => []);
    const pagosData = await cRes.json().catch(() => []);
    const turnosData = await tRes.json().catch(() => []);
    const combosData = await cbRes.json().catch(() => []);
    const miembrosData = await mRes.json().catch(() => []);
    const clientesData = await clRes.json().catch(() => []);
    setProductos(Array.isArray(productosData) ? productosData : []);
    setVentas(Array.isArray(ventasData) ? ventasData : []);
    setPagos(Array.isArray(pagosData) ? pagosData : []);
    setCombos(Array.isArray(combosData) ? combosData : []);
    setMiembros(Array.isArray(miembrosData) ? miembrosData : []);
    setClientes(
      Array.isArray(clientesData)
        ? clientesData.map((c) => ({
            id: c.id,
            nombre: c.nombre,
            telefono: c.telefono,
            esMayorista: !!c.esMayorista,
          }))
        : []
    );
    const turnos = Array.isArray(turnosData) ? turnosData : [];
    setTurnosSinCobrar(
      turnos.filter((t) => !t.pago && (t.estado === 'PENDIENTE' || t.estado === 'COMPLETADO'))
    );
    try {
      const negocioData = await nRes.json();
      if (negocioData.negocio?.rubro) setRubro(negocioData.negocio.rubro);
      if (Array.isArray(negocioData.negocio?.modulos)) setModulosActivos(negocioData.negocio.modulos);
      if (negocioData.negocio?.nombre) setNegocioNombre(negocioData.negocio.nombre);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    try {
      const guardada = window.localStorage.getItem(ULTIMA_VENTA_KEY);
      if (guardada) setUltimaVenta(JSON.parse(guardada));
    } catch {}
  }, []);

  const guardarUltimaVenta = (items) => {
    try {
      window.localStorage.setItem(ULTIMA_VENTA_KEY, JSON.stringify(items));
      setUltimaVenta(items);
    } catch {}
  };

  const esMayoristaCliente = !!clienteSeleccionado?.esMayorista;

  // F4: factor de descuento por ítem (%) -> 0..1
  const factorItem = useCallback((i) => {
    const d = Number(i.descuento) || 0;
    return 1 - Math.min(100, Math.max(0, d)) / 100;
  }, []);
  const subtotalItem = useCallback(
    (i) => i.cantidad * Number(i.precio) * factorItem(i),
    [factorItem]
  );
  const netoVenta = useCallback(
    (v) => (v.items || []).reduce((acc, i) => acc + Number(i.cantidad) * Number(i.precio) * factorItem(i), 0),
    [factorItem]
  );

  // F3: precio a usar según si el cliente elegido es mayorista y el producto tiene precio mayorista
  const precioPara = useCallback(
    (p) => {
      if (!p) return 0;
      const esM = !!clienteSeleccionado?.esMayorista;
      return esM && Number(p.precioMayorista) > 0 ? Number(p.precioMayorista) : Number(p.precio);
    },
    [clienteSeleccionado]
  );

  const totalCarrito = carrito.reduce((acc, i) => acc + subtotalItem(i), 0);
  const descuentoCarrito = carrito.reduce(
    (acc, i) => acc + i.cantidad * Number(i.precio) * (1 - factorItem(i)),
    0
  );
  const ivaCarrito = carrito.reduce(
    (acc, i) => acc + i.cantidad * Number(i.precio) * factorItem(i) * ((Number(i.iva) || 0) / 100),
    0
  );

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
          ventaId: v.id,
          pagoId: null,
          fecha: v.fecha,
          tipo: 'producto',
          titulo: v.items.map((i) => `${i.cantidad}× ${i.nombre}`).join(' · '),
          sub: 'Venta de productos',
          detalle: `${METODO_NOMBRE[v.metodo] || v.metodo}${
            v.miembro?.usuario?.nombre ? ` · ${v.miembro.usuario.nombre}` : ''
          }`,
          monto: netoVenta(v),
          items: v.items || [],
          metodo: v.metodo,
          vendedor: v.miembro?.usuario?.nombre || '',
          anulado: !!v.anulado,
          motivoAnulacion: v.motivoAnulacion || '',
        })),
      ].sort((a, b) => new Date(b.fecha) - new Date(a.fecha)),
    [pagos, ventas, netoVenta]
  );

  const hoy = new Date().toDateString();
  const ventasValidas = ventas.filter((v) => !v.anulado);
  const ventasHoy = ventasValidas.filter((v) => new Date(v.fecha).toDateString() === hoy);
  const pagosHoy = pagos.filter((p) => new Date(p.fecha).toDateString() === hoy);
  const vendidoHoy = ventasHoy.reduce((acc, v) => acc + netoVenta(v), 0);
  const cobradoHoy = pagosHoy.reduce((acc, p) => acc + Number(p.monto || 0), 0);
  const stockBajo = productos.filter((p) => p.stock <= 3);
  const totalHistorial = historial.reduce((acc, h) => acc + (h.anulado ? 0 : h.monto), 0);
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
          : 'Productos con 3 unidades o menos',
      tono: stockBajo.length > 0 ? 'aviso' : '',
    });
  }
  if (tieneProductos) {
    const margen = margenBruto(ventasValidas);
    kpis.push({
      label: 'Ganancia de productos',
      valor: formatearMonto(margen.total),
      sub:
        margen.totalVenta > 0
          ? `Te queda el ${margen.pct}% de lo vendido`
          : 'Sin ventas de productos todavía',
      tono: '',
    });
  }

  const addProducto = (p) => {
    setCarrito((prev) => {
      const existente = prev.find((i) => i.productoId === p.id);
      const yaEnCarrito = existente?.cantidad || 0;
      if (yaEnCarrito >= p.stock) return prev;
      const linea = {
        productoId: p.id,
        cantidad: 1,
        precio: precioPara(p),
        nombre: p.nombre,
        iva: p.iva,
        descuento: 0,
        unidad: p.unidad || 'unidad',
        esMayorista: esMayoristaCliente,
      };
      if (existente) {
        return prev.map((i) => (i.productoId === p.id ? { ...i, cantidad: i.cantidad + 1 } : i));
      }
      return [...prev, linea];
    });
  };

  const quitarProducto = (productoId) => {
    setCarrito((prev) => prev.filter((i) => i.productoId !== productoId));
  };

  // Al cambiar el cliente, los precios del carrito se recalculan (mayorista o normal)
  const onSeleccionarCliente = (c) => {
    setClienteSeleccionado(c);
    const esM = !!c?.esMayorista;
    setCarrito((prev) =>
      prev.map((i) => {
        const p = productos.find((pp) => pp.id === i.productoId);
        if (!p) return i;
        return {
          ...i,
          precio: esM && Number(p.precioMayorista) > 0 ? Number(p.precioMayorista) : Number(p.precio),
          esMayorista: esM,
        };
      })
    );
  };

  const setDescuentoLinea = (productoId, valor) => {
    const n = Number(valor);
    const clamp = Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0;
    setCarrito((prev) =>
      prev.map((i) => (i.productoId === productoId ? { ...i, descuento: clamp } : i))
    );
  };

  const abrirTiquetVenta = (m) => {
    setTiquetVenta({
      ventaId: m.ventaId,
      fecha: m.fecha,
      metodo: m.metodo,
      vendedor: m.vendedor,
      items: m.items || [],
    });
  };

  const setCantidadLinea = (productoId, valor, tope) => {
    const n = Math.floor(Number(valor)) || 1;
    const cantidad = Math.min(Math.max(1, n), Math.max(1, tope));
    setCarrito((prev) => prev.map((i) => (i.productoId === productoId ? { ...i, cantidad } : i)));
  };

  const vaciarVenta = () => {
    setCarrito([]);
    setRecibido('');
    setClienteSeleccionado(null);
  };

  const catalogo = productos.filter((p) =>
    p.nombre.toLowerCase().includes(filtroCatalogo.trim().toLowerCase())
  );

  const venderCarrito = async () => {
    if (carrito.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch('/api/ventas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: carrito.map((i) => ({
            productoId: i.productoId,
            cantidad: i.cantidad,
            descuento: Number(i.descuento) || 0,
          })),
          metodo,
          miembroId: vendedorCarritoId || undefined,
          clienteId: clienteSeleccionado?.id || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'No se pudo registrar la venta');
      guardarUltimaVenta(carrito.map((i) => ({ productoId: i.productoId, cantidad: i.cantidad })));
      toast.success(`Venta registrada por ${formatearMonto(totalCarrito)}.`);
      await fetchData();
      vaciarVenta();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const repetirUltimaVenta = () => {
    if (ultimaVenta.length === 0) return;
    const items = ultimaVenta
      .map((u) => {
        const p = productos.find((prod) => prod.id === Number(u.productoId));
        if (!p || p.stock === 0) return null;
        const cant = Math.max(1, Math.min(Number(u.cantidad) || 1, p.stock));
        return { productoId: p.id, cantidad: cant, precio: precioPara(p), nombre: p.nombre, iva: p.iva, descuento: 0, unidad: p.unidad || 'unidad', esMayorista: esMayoristaCliente };
      })
      .filter(Boolean);
    if (items.length === 0) {
      toast.error('No se pudieron repetir los productos de la última venta');
      return;
    }
    setCarrito(items);
  };

  const abrirAnulacion = (m) => {
    setVentaAAnular(m);
    setMotivoAnulacion('');
  };

  const anularVenta = async () => {
    if (!ventaAAnular) return;
    const motivo = motivoAnulacion.trim();
    if (!motivo) {
      toast.error('Indicá un motivo para anular la venta');
      return;
    }
    setAnulando(true);
    try {
      const res = await fetch(`/api/ventas/${ventaAAnular.ventaId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ motivo }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'No se pudo anular la venta');
      toast.success('Venta anulada y stock restaurado.');
      setVentaAAnular(null);
      await fetchData();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setAnulando(false);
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
      ? [{ id: 'productos', label: 'Vender' }]
      : []),
    ...(combos.length > 0 ? [{ id: 'combos', label: 'Combos' }] : []),
    { id: 'historial', label: 'Movimientos' },
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        title="Ventas"
        action={
          tieneProductos && tab === 'productos' && ultimaVenta.length > 0 ? (
            <Button variant="secondary" onClick={repetirUltimaVenta}>
              <Icono nombre="refresh" size={18} /> Repetir la última
            </Button>
          ) : null
        }
      />

      {tab === 'historial' && usaTurnos && turnosSinCobrar.length > 0 && (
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
            Ver turnos
          </Link>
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
          </button>
        ))}
      </div>

      {loading ? (
        <FilasEsqueleto />
      ) : (
        <>
          {tab === 'combos' && <MetodoBar value={metodo} onChange={setMetodo} />}

          {tab === 'productos' && productos.length === 0 && (
            <div className={styles.vacio}>
              <EmptyState
                icono="package"
                titulo="Todavía no cargaste productos"
                detalle="Cargalos una vez y después los vendés desde acá: el stock se descuenta solo."
              >
                <Link href="/productos" className={styles.enlace}>
                  Ir a Productos
                </Link>
              </EmptyState>
            </div>
          )}

          {tab === 'productos' && productos.length > 0 && (
            <div className={styles.venta}>
              <section className={styles.catalogo} aria-label="Productos">
                <div className={styles.catalogoFiltro}>
                  <Icono nombre="search" size={20} />
                  <input
                    type="search"
                    value={filtroCatalogo}
                    onChange={(e) => setFiltroCatalogo(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter') return;
                      const primero = catalogo.find((p) => p.stock > 0);
                      if (!primero) return;
                      addProducto(primero);
                      setFiltroCatalogo('');
                    }}
                    placeholder="Buscar un producto"
                    aria-label="Buscar un producto"
                  />
                </div>
                <div className={styles.catalogoLista}>
                  {catalogo.map((p) => {
                    const enCarrito = carrito.find((i) => i.productoId === p.id)?.cantidad || 0;
                    const agotado = p.stock <= 0;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className={`${styles.catItem} ${enCarrito ? styles.catElegido : ''}`}
                        onClick={() => addProducto(p)}
                        disabled={agotado || enCarrito >= p.stock}
                      >
                        <span className={styles.catNombre}>{p.nombre}</span>
                        <span className={styles.catPrecio}>{formatearMonto(precioPara(p))}</span>
                        <span className={`${styles.catStock} ${p.stock <= 3 ? styles.catPoco : ''}`}>
                          {agotado ? 'Sin stock' : `${p.stock === 1 ? 'Queda' : 'Quedan'} ${p.stock}`}
                        </span>
                        {enCarrito > 0 && <span className={styles.catCantidad}>{enCarrito}</span>}
                      </button>
                    );
                  })}
                  {catalogo.length === 0 && (
                    <p className={styles.carritoVacio}>No hay ningún producto con “{filtroCatalogo}”.</p>
                  )}
                </div>
              </section>

              <section className={styles.carrito} aria-label="Esta venta">
                <div className={styles.carritoHead}>
                  <h2 className={styles.carritoTitulo}>Esta venta</h2>
                  {carrito.length > 0 && (
                    <button type="button" className={styles.carritoLimpiar} onClick={vaciarVenta}>
                      Vaciar
                    </button>
                  )}
                </div>

                {carrito.length === 0 ? (
                  <p className={styles.carritoVacio}>Tocá un producto para empezar.</p>
                ) : (
                  <ul className={styles.carritoLista}>
                    {carrito.map((i) => {
                      const tope = productos.find((p) => p.id === i.productoId)?.stock ?? i.cantidad;
                      return (
                        <li key={i.productoId} className={styles.carritoItem}>
                          <span className={styles.carritoNombre}>{i.nombre}</span>
                          <span className={styles.carritoSubtotal}>{formatearMonto(subtotalItem(i))}</span>
                          <div className={styles.qty}>
                            <button
                              type="button"
                              className={styles.qtyBtn}
                              onClick={() => (i.cantidad > 1 ? setCantidadLinea(i.productoId, i.cantidad - 1, tope) : quitarProducto(i.productoId))}
                              aria-label={i.cantidad > 1 ? `Quitar una unidad de ${i.nombre}` : `Sacar ${i.nombre}`}
                            >
                              <Icono nombre={i.cantidad > 1 ? 'minus' : 'trash'} size={17} />
                            </button>
                            <input
                              type="number"
                              inputMode="numeric"
                              min="1"
                              max={tope}
                              value={i.cantidad}
                              onChange={(e) => setCantidadLinea(i.productoId, e.target.value, tope)}
                              onFocus={(e) => e.target.select()}
                              className={styles.qtyInput}
                              aria-label={`Cantidad de ${i.nombre}`}
                            />
                            <button
                              type="button"
                              className={styles.qtyBtn}
                              onClick={() => setCantidadLinea(i.productoId, i.cantidad + 1, tope)}
                              disabled={i.cantidad >= tope}
                              aria-label={`Agregar una unidad de ${i.nombre}`}
                            >
                              <Icono nombre="plus" size={17} />
                            </button>
                          </div>
                          <label className={styles.descWrap}>
                            Descuento
                            <input
                              type="number"
                              inputMode="numeric"
                              min="0"
                              max="100"
                              step="1"
                              value={i.descuento}
                              onChange={(e) => setDescuentoLinea(i.productoId, e.target.value)}
                              onFocus={(e) => e.target.select()}
                              className={styles.descInput}
                              aria-label={`Descuento en % para ${i.nombre}`}
                            />
                            %
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}

                <MetodoBar
                  value={metodo}
                  onChange={(m) => {
                    setMetodo(m);
                    if (m !== 'EFECTIVO') setRecibido('');
                  }}
                />

                {metodo === 'EFECTIVO' && carrito.length > 0 && (
                  <div className={styles.recibido}>
                    <label htmlFor="recibido">Paga con</label>
                    <input
                      id="recibido"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="0.01"
                      value={recibido}
                      onChange={(e) => setRecibido(e.target.value)}
                      placeholder="$"
                    />
                    {Number(recibido) > 0 && (
                      <span className={`${styles.vuelto} ${Number(recibido) < totalCarrito ? styles.falta : ''}`}>
                        {Number(recibido) < totalCarrito ? 'Faltan ' : 'Vuelto '}
                        {formatearMonto(Math.abs(Number(recibido) - totalCarrito))}
                      </span>
                    )}
                  </div>
                )}

                <details className={styles.mas}>
                  <summary>
                    Cliente{vendedores.length > 0 && ' y vendedor'}
                    {clienteSeleccionado && `: ${clienteSeleccionado.nombre}`}
                    <Icono nombre="chevronDown" size={18} />
                  </summary>
                  <BuscadorCliente
                    clientes={clientes}
                    seleccionado={clienteSeleccionado}
                    onSeleccionar={onSeleccionarCliente}
                    placeholder="Nombre o teléfono"
                    idBase="cliente-carrito"
                  />
                  {vendedores.length > 0 && (
                    <div className={styles.campo}>
                      <label className={styles.label} htmlFor="vendedorCarrito">
                        Vendedor
                      </label>
                      <select
                        id="vendedorCarrito"
                        className={styles.select}
                        value={vendedorCarritoId}
                        onChange={(e) => setVendedorCarritoId(e.target.value)}
                      >
                        <option value="">Sin vendedor</option>
                        {vendedores.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nombre}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </details>

                <div className={styles.carritoTotal}>
                  <span>Total</span>
                  <span className={styles.totalValor}>{formatearMonto(totalCarrito)}</span>
                </div>
                {(esMayoristaCliente || descuentoCarrito > 0 || ivaCarrito > 0) && (
                  <p className={styles.carritoTotalNota}>
                    {[
                      esMayoristaCliente && 'Con precios mayoristas.',
                      descuentoCarrito > 0 && `Con ${formatearMonto(descuentoCarrito)} de descuento.`,
                      ivaCarrito > 0 && `IVA aproximado: ${formatearMonto(ivaCarrito)}.`,
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  </p>
                )}
                <Button size="lg" onClick={venderCarrito} disabled={carrito.length === 0 || saving}>
                  {saving ? 'Guardando…' : 'Cobrar'}
                </Button>
                {carrito.length > 0 && (
                  <Button variant="ghost" onClick={() => setTiquetCarrito(true)} disabled={saving} type="button">
                    <Icono nombre="print" size={18} /> Imprimir tique
                  </Button>
                )}
              </section>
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
            <div className={styles.historial}>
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
                    <li
                      key={m.key}
                      className={`${styles.fila} ${m.anulado ? styles.filaAnulada : ''}`}
                    >
                      <span className={styles.filaTile}>
                        <Icono nombre={m.tipo === 'turno' ? 'scissors' : 'package'} size={18} />
                      </span>
                      <div className={styles.filaTexto}>
                        <span
                          className={`${styles.filaNombre} ${styles.nombreLargo} ${
                            m.anulado ? styles.nombreAnulada : ''
                          }`}
                        >
                          {m.titulo}
                        </span>
                        {m.sub && <span className={styles.filaSub}>{m.sub}</span>}
                        <span className={styles.filaMeta}>
                          {diaLegible(m.fecha)} {horaCorta(m.fecha)} · {m.detalle}
                        </span>
                        {m.anulado && (
                          <span className={styles.filaSub}>
                            <Pill tone="red">Anulada</Pill>
                            {m.motivoAnulacion && (
                              <span className={styles.motivoAnulacion}> · {m.motivoAnulacion}</span>
                            )}
                          </span>
                        )}
                      </div>
                      <div className={styles.filaMonto}>
                        <span
                          className={`${styles.montoValor} ${
                            m.anulado ? styles.montoAnulada : ''
                          }`}
                        >
                          {formatearMonto(m.monto)}
                        </span>
                      </div>
                      <div className={styles.filaAcciones}>
                        {m.tipo === 'producto' && !m.anulado && (
                          <>
                            <Button variant="ghost" size="sm" onClick={() => abrirTiquetVenta(m)}>
                              <Icono nombre="print" size={15} /> Tique
                            </Button>
                            <Button variant="ghostRed" size="sm" onClick={() => abrirAnulacion(m)}>
                              Anular
                            </Button>
                          </>
                        )}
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

      {tiquetCarrito && (
        <TiquetImprimir
          negocioNombre={negocioNombre}
          numero={null}
          fecha={new Date().toISOString()}
          cliente={clienteSeleccionado}
          vendedor={vendedores.find((m) => m.id === Number(vendedorCarritoId))?.nombre || ''}
          metodo={metodo}
          items={carrito.map((i) => ({
            nombre: i.nombre,
            cantidad: i.cantidad,
            precio: Number(i.precio),
            descuento: Number(i.descuento) || 0,
            unidad: i.unidad || '',
          }))}
          onClose={() => setTiquetCarrito(false)}
        />
      )}

      {tiquetVenta && (
        <TiquetImprimir
          negocioNombre={negocioNombre}
          numero={`Venta #${tiquetVenta.ventaId}`}
          fecha={tiquetVenta.fecha}
          cliente={null}
          vendedor={tiquetVenta.vendedor}
          metodo={tiquetVenta.metodo}
          items={tiquetVenta.items.map((i) => ({
            nombre: i.nombre,
            cantidad: i.cantidad,
            precio: Number(i.precio),
            descuento: Number(i.descuento || 0),
            unidad: i.unidad || '',
          }))}
          onClose={() => setTiquetVenta(null)}
        />
      )}

      {ventaAAnular && (
        <Modal title="Anular venta" size="sm" onClose={() => setVentaAAnular(null)}>
          <div className={styles.anulacionBody}>
            <p className={styles.anulacionTexto}>
              Se devuelve el stock de los productos y la venta queda marcada como anulada. No se
              puede deshacer.
            </p>
            <Input
              label="Motivo de la anulación *"
              name="motivoAnulacion"
              value={motivoAnulacion}
              onChange={(e) => setMotivoAnulacion(e.target.value)}
              placeholder="Ej: el cliente devolvió el producto"
              disabled={anulando}
              autoFocus
            />
            <div className={styles.anulacionAcciones}>
              <Button
                variant="ghost"
                onClick={() => setVentaAAnular(null)}
                disabled={anulando}
                type="button"
              >
                Cancelar
              </Button>
              <Button
                variant="danger"
                onClick={anularVenta}
                disabled={anulando || !motivoAnulacion.trim()}
                type="button"
              >
                {anulando ? 'Anulando...' : 'Anular venta'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
