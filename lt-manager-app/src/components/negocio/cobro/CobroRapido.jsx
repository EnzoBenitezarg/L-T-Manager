'use client';

// Panel de cobro: se abre al costado (abajo en el celular) desde cualquier pantalla.
// Un solo lugar para cobrar un turno: monto, método, dividir, pase, descuento,
// propina, puntos, productos y "queda debiendo". Ver lib/cobroRapido.js.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Dialog } from '@base-ui/react/dialog';
import Button from '@/components/ui/Button';
import ComboBox from '@/components/ui/ComboBox';
import Icono from '@/components/ui/Icono';
import Skeleton from '@/components/ui/Skeleton';
import { toast } from '@/lib/toast';
import { parseConfig } from '@/lib/negocioConfig';
import { calcularDescuentoPorPuntos, calcularPuntosGanados, calcularPuntosMaximosCanjeables } from '@/lib/puntos';
import { formatearMonto as money, METODO_NOMBRE } from '@/lib/formato';
import { diaLegible, horaCorta } from '@/lib/fecha';
import {
  escucharAbrirCobro,
  avisarCobroHecho,
  saldoDelTurno,
  calcularCobro,
  revisarDivision,
  ordenarPorCobrar,
} from '@/lib/cobroRapido';
import { deshacerCobro, deshacerFiado } from '@/lib/deshacer';
import styles from './CobroRapido.module.css';

const METODOS = [
  { id: 'EFECTIVO', icono: 'cash' },
  { id: 'TRANSFERENCIA', icono: 'bank' },
  { id: 'TARJETA', icono: 'card' },
];
const DIVIDIR = 'MIXTO';
const PASE = 'PASE';

const num = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

const jsonSeguro = (res, vacio) => res.json().catch(() => vacio);

// Datos que casi no cambian: se piden una vez por visita al panel.
let configCache = null;
async function traerConfig() {
  if (configCache) return configCache;
  const res = await fetch('/api/negocios/activo');
  const data = await jsonSeguro(res, {});
  if (res.ok) configCache = parseConfig(data.negocio?.config);
  return configCache || {};
}

function haceDias(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function cuandoFue(fecha) {
  const d = new Date(fecha);
  const hoy = new Date().toDateString() === d.toDateString();
  return hoy ? `hoy ${horaCorta(fecha)}` : `${diaLegible(fecha)} ${horaCorta(fecha)}`;
}

// ─── Paso 1: elegir el turno ────────────────────────────────────────────
function ElegirTurno({ onElegir, onSinTurno }) {
  const [turnos, setTurnos] = useState(null);
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    let vivo = true;
    fetch(`/api/turnos?desde=${haceDias(60)}&hasta=${haceDias(0)}`)
      .then((r) => jsonSeguro(r, []))
      .then((lista) => {
        if (!vivo) return;
        const arr = Array.isArray(lista) ? lista : [];
        setTurnos(arr.filter((t) => t.estado === 'PENDIENTE' && !t.pago));
      })
      .catch(() => vivo && setTurnos([]));
    return () => { vivo = false; };
  }, []);

  const { deHoy, antes } = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const filtrados = (turnos || []).filter(
      (t) =>
        !q ||
        t.cliente?.nombre?.toLowerCase().includes(q) ||
        t.servicio?.nombre?.toLowerCase().includes(q)
    );
    return ordenarPorCobrar(filtrados);
  }, [turnos, busqueda]);

  const fila = (t) => (
    <li key={t.id}>
      <button type="button" className={styles.elegible} onClick={() => onElegir(t)}>
        <span className={styles.elegibleHora}>{horaCorta(t.fecha)}</span>
        <span className={styles.elegibleTexto}>
          <strong>{t.cliente?.nombre}</strong>
          <span>{t.servicio?.nombre}{new Date(t.fecha).toDateString() !== new Date().toDateString() && ` · ${diaLegible(t.fecha)}`}</span>
        </span>
        <span className={styles.elegibleMonto}>{money(saldoDelTurno(t))}</span>
        <Icono nombre="chevronRight" size={18} />
      </button>
    </li>
  );

  return (
    <div className={styles.cuerpo}>
      <label className={styles.buscar}>
        <Icono nombre="search" size={18} />
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar cliente o servicio"
          aria-label="Buscar turno por cliente o servicio"
        />
      </label>

      {turnos === null ? (
        <ul className={styles.elegibles} aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className={styles.elegibleEsqueleto}>
              <Skeleton width="44px" height="16px" />
              <Skeleton width="60%" height="16px" />
            </li>
          ))}
        </ul>
      ) : deHoy.length + antes.length === 0 ? (
        <p className={styles.vacio}>
          {busqueda ? 'Ningún turno por cobrar coincide con la búsqueda.' : 'No quedan turnos por cobrar. Todo al día.'}
        </p>
      ) : (
        <>
          {deHoy.length > 0 && (
            <section>
              <h3 className={styles.grupo}>Hoy</h3>
              <ul className={styles.elegibles}>{deHoy.map(fila)}</ul>
            </section>
          )}
          {antes.length > 0 && (
            <section>
              <h3 className={styles.grupo}>Días anteriores</h3>
              <ul className={styles.elegibles}>{antes.map(fila)}</ul>
            </section>
          )}
        </>
      )}

      <button type="button" className={styles.sinTurno} onClick={onSinTurno}>
        <Icono nombre="plus" size={18} />
        <span>
          <strong>Vino sin turno</strong>
          <span>Elegís cliente y servicio, y queda anotado como hecho</span>
        </span>
      </button>
    </div>
  );
}

// ─── Paso 1 bis: vino sin turno ─────────────────────────────────────────
function SinTurno({ onSeguir }) {
  const [clientes, setClientes] = useState(null);
  const [servicios, setServicios] = useState(null);
  const [clienteId, setClienteId] = useState('');
  const [servicioId, setServicioId] = useState('');

  useEffect(() => {
    let vivo = true;
    Promise.all([
      fetch('/api/clientes').then((r) => jsonSeguro(r, [])),
      fetch('/api/servicios').then((r) => jsonSeguro(r, [])),
    ]).then(([c, s]) => {
      if (!vivo) return;
      setClientes(Array.isArray(c) ? c : []);
      setServicios(Array.isArray(s) ? s.filter((x) => x.activo !== false) : []);
    });
    return () => { vivo = false; };
  }, []);

  const cliente = clientes?.find((c) => c.id === Number(clienteId));
  const servicio = servicios?.find((s) => s.id === Number(servicioId));

  if (!clientes || !servicios) {
    return (
      <div className={styles.cuerpo} aria-hidden="true">
        <Skeleton height="44px" />
        <Skeleton height="44px" />
      </div>
    );
  }

  return (
    <form
      className={styles.cuerpo}
      onSubmit={(e) => {
        e.preventDefault();
        if (cliente && servicio) onSeguir({ id: null, cliente, servicio, senia: 0, fecha: new Date().toISOString() });
      }}
    >
      <ComboBox
        label="Cliente"
        options={clientes.map((c) => ({ id: c.id, nombre: c.nombre, detalle: c.telefono || '' }))}
        secondary="detalle"
        placeholder="Elegir cliente..."
        searchPlaceholder="Buscar por nombre o teléfono..."
        onSelect={(v) => setClienteId(v)}
      />
      <ComboBox
        label="Servicio"
        options={servicios.map((s) => ({ id: s.id, nombre: s.nombre, detalle: money(s.precio) }))}
        secondary="detalle"
        placeholder="Elegir servicio..."
        searchPlaceholder="Buscar servicio..."
        onSelect={(v) => setServicioId(v)}
      />
      <Button type="submit" disabled={!cliente || !servicio}>Seguir</Button>
    </form>
  );
}

// ─── Paso 2: cobrar ─────────────────────────────────────────────────────
function Cobrar({ turno, onHecho, ocupado, setOcupado }) {
  const [lista, setLista] = useState(String(saldoDelTurno(turno)));
  const [metodo, setMetodo] = useState('EFECTIVO');
  const [partes, setPartes] = useState([]);
  const [ajustesAbiertos, setAjustesAbiertos] = useState(false);
  const [descuento, setDescuento] = useState('');
  const [propina, setPropina] = useState('');
  const [canjeTxt, setCanjeTxt] = useState('');
  const [config, setConfig] = useState(configCache);
  const [pases, setPases] = useState([]);
  const [paseId, setPaseId] = useState('');
  const [productosAbiertos, setProductosAbiertos] = useState(false);
  const [catalogo, setCatalogo] = useState(null);
  const [productos, setProductos] = useState([]);
  const montoRef = useRef(null);

  useEffect(() => {
    let vivo = true;
    if (!configCache) traerConfig().then((c) => vivo && setConfig(c));
    if (turno.cliente?.id) {
      fetch(`/api/pases?clienteId=${turno.cliente.id}`)
        .then((r) => jsonSeguro(r, []))
        .then((arr) => {
          if (!vivo || !Array.isArray(arr)) return;
          setPases(arr.filter((p) => p.vigente && (!p.servicioId || p.servicioId === turno.servicio?.id)));
        })
        .catch(() => {});
    }
    return () => { vivo = false; };
  }, [turno]);

  useEffect(() => {
    if (!productosAbiertos || catalogo) return;
    let vivo = true;
    fetch('/api/productos')
      .then((r) => jsonSeguro(r, []))
      .then((arr) => vivo && setCatalogo(Array.isArray(arr) ? arr.filter((p) => p.stock > 0) : []))
      .catch(() => vivo && setCatalogo([]));
    return () => { vivo = false; };
  }, [productosAbiertos, catalogo]);

  const conPase = metodo === PASE;
  const puntosCliente = Number(turno.cliente?.puntos) || 0;
  const fidelizacion = Boolean(config?.fidelizacionActiva) && Boolean(turno.cliente?.id) && puntosCliente > 0;
  const base = Math.max(0, num(lista) - num(descuento));
  const maxCanje = fidelizacion ? calcularPuntosMaximosCanjeables(base, puntosCliente, config) : 0;
  const canje = Math.min(Math.max(0, Math.floor(num(canjeTxt))), maxCanje);
  const descuentoCanje = canje > 0 ? calcularDescuentoPorPuntos(canje, config) : 0;

  const cuenta = calcularCobro({
    lista: conPase ? 0 : num(lista),
    descuento: conPase ? 0 : num(descuento),
    canje: conPase ? 0 : descuentoCanje,
    propina: conPase ? 0 : num(propina),
    productos,
  });
  const puntosGanados =
    config?.fidelizacionActiva && turno.cliente?.id ? calcularPuntosGanados(cuenta.servicio, config) : 0;
  const division = revisarDivision(partes, cuenta.servicio);

  const elegirMetodo = (m) => {
    setMetodo(m);
    if (m === DIVIDIR && partes.length === 0) {
      const mitad = Math.round((cuenta.servicio / 2) * 100) / 100;
      setPartes([
        { metodo: 'EFECTIVO', monto: String(mitad) },
        { metodo: 'TRANSFERENCIA', monto: String(Math.round((cuenta.servicio - mitad) * 100) / 100) },
      ]);
    }
    if (m === PASE && pases.length === 1) setPaseId(String(pases[0].id));
  };

  const cambiarParte = (i, campo, valor) =>
    setPartes((prev) => prev.map((p, j) => (j === i ? { ...p, [campo]: valor } : p)));

  const sumarProducto = (id) => {
    const prod = catalogo?.find((p) => p.id === Number(id));
    if (!prod) return;
    setProductos((prev) => {
      const ya = prev.find((p) => p.productoId === prod.id);
      if (ya) {
        if (ya.cantidad >= prod.stock) {
          toast.error(`Solo quedan ${prod.stock} de ${prod.nombre}`);
          return prev;
        }
        return prev.map((p) => (p.productoId === prod.id ? { ...p, cantidad: p.cantidad + 1 } : p));
      }
      return [...prev, { productoId: prod.id, nombre: prod.nombre, precio: Number(prod.precio), cantidad: 1, stock: prod.stock }];
    });
  };

  const moverCantidad = (id, delta) =>
    setProductos((prev) =>
      prev
        .map((p) => (p.productoId === id ? { ...p, cantidad: Math.min(p.stock, p.cantidad + delta) } : p))
        .filter((p) => p.cantidad > 0)
    );

  const destinoTurno = turno.id
    ? { turnoId: turno.id }
    : { clienteId: turno.cliente.id, servicioId: turno.servicio.id };

  const listo =
    !ocupado &&
    (conPase ? Boolean(paseId) : cuenta.servicio > 0 && (metodo !== DIVIDIR || division.ok));

  const enviar = async (e) => {
    e?.preventDefault();
    if (!listo) return;
    setOcupado(true);
    try {
      const cuerpo = conPase
        ? { ...destinoTurno, paseId: Number(paseId) }
        : {
            ...destinoTurno,
            monto: cuenta.lista,
            descuento: cuenta.descuento,
            puntosCanje: canje,
            propina: cuenta.propina,
            metodo,
            desglose:
              metodo === DIVIDIR
                ? partes.filter((p) => num(p.monto) > 0).map((p) => ({ metodo: p.metodo, monto: num(p.monto) }))
                : undefined,
            productos: productos.map(({ productoId, cantidad, precio }) => ({ productoId, cantidad, precio })),
          };
      const res = await fetch('/api/cobros', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpo),
      });
      const data = await jsonSeguro(res, {});
      if (!res.ok) throw new Error(data.error || 'No se pudo registrar el cobro');
      const completa = data?.sellos?.find((s) => s.completada);
      if (completa) toast.success(`Tarjeta completa: ${completa.nombre}. Premio: ${completa.recompensa}`, { duration: 6000 });
      onHecho({
        tipo: conPase ? 'pase' : 'cobro',
        total: cuenta.total,
        metodo: conPase ? 'PASE' : metodo,
        pagoId: data.id,
        turnoId: data.turnoId ?? turno.id,
      });
    } catch (error) {
      toast.error(error.message);
    } finally {
      setOcupado(false);
    }
  };

  const quedaDebiendo = async () => {
    setOcupado(true);
    try {
      const res = turno.id
        ? await fetch('/api/cobros', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ turnoId: turno.id, accion: 'FALTA_PAGAR' }),
          })
        : await fetch('/api/cobros', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...destinoTurno, metodo: 'EFECTIVO', monto: 0, fiado: cuenta.servicio }),
          });
      const data = await jsonSeguro(res, {});
      if (!res.ok) throw new Error(data.error || 'No se pudo anotar la deuda');
      onHecho({ tipo: 'debe', total: cuenta.servicio, turnoId: data.turnoId ?? turno.id });
    } catch (error) {
      toast.error(error.message);
    } finally {
      setOcupado(false);
    }
  };

  const resumenAjustes = [
    cuenta.descuento > 0 && `−${money(cuenta.descuento)} descuento`,
    cuenta.canje > 0 && `−${money(cuenta.canje)} en puntos`,
    cuenta.propina > 0 && `+${money(cuenta.propina)} propina`,
  ].filter(Boolean);

  return (
    <form className={styles.cobrar} onSubmit={enviar}>
      <div className={styles.cuerpo}>
        {/* Lo que se cobra: el número manda */}
        <div className={styles.monto}>
          <label htmlFor="cobro-monto" className={styles.montoEtiqueta}>
            {conPase ? 'Se descuenta una sesión del pase' : 'Precio del servicio'}
          </label>
          {!conPase && (
            <div className={styles.montoCampo} onClick={() => montoRef.current?.focus()}>
              <span aria-hidden="true">$</span>
              <input
                ref={montoRef}
                id="cobro-monto"
                inputMode="decimal"
                autoComplete="off"
                value={lista}
                onChange={(e) => setLista(e.target.value.replace(/[^\d.,]/g, ''))}
                onFocus={(e) => e.target.select()}
                aria-describedby="cobro-monto-nota"
              />
              <Icono nombre="edit" size={16} />
            </div>
          )}
          <span id="cobro-monto-nota" className={styles.montoNota}>
            {turno.senia > 0
              ? `Ya dejó ${money(turno.senia)} de seña (precio ${money(turno.servicio?.precio)})`
              : conPase
                ? `Pase de ${turno.cliente?.nombre}`
                : 'Tocá el número si cobrás otro precio'}
          </span>
        </div>

        {/* Cómo paga */}
        <fieldset className={styles.bloque}>
          <legend className={styles.bloqueTitulo}>Cómo paga</legend>
          <div className={styles.metodos} role="radiogroup">
            {METODOS.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={metodo === m.id}
                className={styles.metodo}
                onClick={() => elegirMetodo(m.id)}
              >
                <Icono nombre={m.icono} size={20} />
                {METODO_NOMBRE[m.id]}
              </button>
            ))}
            <button
              type="button"
              role="radio"
              aria-checked={metodo === DIVIDIR}
              className={styles.metodo}
              onClick={() => elegirMetodo(DIVIDIR)}
            >
              <Icono nombre="walletCard" size={20} />
              Dividir
            </button>
            {pases.length > 0 && (
              <button
                type="button"
                role="radio"
                aria-checked={conPase}
                className={styles.metodo}
                onClick={() => elegirMetodo(PASE)}
              >
                <Icono nombre="gift" size={20} />
                Pase
              </button>
            )}
          </div>

          {metodo === DIVIDIR && (
            <div className={styles.partes}>
              {partes.map((p, i) => (
                <div key={i} className={styles.parte}>
                  <select
                    value={p.metodo}
                    onChange={(e) => cambiarParte(i, 'metodo', e.target.value)}
                    aria-label={`Método de la parte ${i + 1}`}
                  >
                    {METODOS.map((m) => <option key={m.id} value={m.id}>{METODO_NOMBRE[m.id]}</option>)}
                  </select>
                  <span className={styles.parteMonto}>
                    <span aria-hidden="true">$</span>
                    <input
                      inputMode="decimal"
                      value={p.monto}
                      onChange={(e) => cambiarParte(i, 'monto', e.target.value.replace(/[^\d.,]/g, ''))}
                      aria-label={`Monto de la parte ${i + 1}`}
                    />
                  </span>
                  <button
                    type="button"
                    className={styles.iconoBtn}
                    onClick={() => setPartes((prev) => prev.filter((_, j) => j !== i))}
                    disabled={partes.length <= 2}
                    aria-label={`Quitar la parte ${i + 1}`}
                  >
                    <Icono nombre="x" size={16} />
                  </button>
                </div>
              ))}
              <div className={styles.partesPie}>
                <button
                  type="button"
                  className={styles.textoBtn}
                  onClick={() => setPartes((prev) => [...prev, { metodo: 'TARJETA', monto: division.falta > 0 ? String(division.falta) : '' }])}
                >
                  <Icono nombre="plus" size={16} /> Otra parte
                </button>
                <span className={division.ok ? styles.ok : styles.aviso} aria-live="polite">
                  {division.ok
                    ? 'Suma justo'
                    : division.falta > 0
                      ? `Faltan ${money(division.falta)}`
                      : division.falta < 0
                        ? `Sobran ${money(-division.falta)}`
                        : 'Poné al menos dos partes'}
                </span>
              </div>
            </div>
          )}

          {conPase && (
            <div className={styles.pases} role="radiogroup" aria-label="Pase a usar">
              {pases.map((p) => (
                <label key={p.id} className={styles.pase}>
                  <input
                    type="radio"
                    name="pase"
                    checked={paseId === String(p.id)}
                    onChange={() => setPaseId(String(p.id))}
                  />
                  <span>{p.nombre}</span>
                  <span className={styles.paseSaldo}>
                    {p.saldo} {p.saldo === 1 ? 'sesión' : 'sesiones'}
                  </span>
                </label>
              ))}
            </div>
          )}
        </fieldset>

        {/* Ajustes: se abren solo si hacen falta */}
        {!conPase && (
          <div className={styles.plegable}>
            <button
              type="button"
              className={styles.plegableBoton}
              aria-expanded={ajustesAbiertos}
              onClick={() => setAjustesAbiertos((v) => !v)}
            >
              <span>
                <strong>Descuento, propina{fidelizacion ? ' o puntos' : ''}</strong>
                {resumenAjustes.length > 0 && <span className={styles.plegableResumen}>{resumenAjustes.join(' · ')}</span>}
              </span>
              <Icono nombre={ajustesAbiertos ? 'chevronUp' : 'chevronDown'} size={18} />
            </button>
            {ajustesAbiertos && (
              <div className={styles.plegableCuerpo}>
                <div className={styles.dosCampos}>
                  <label className={styles.campo}>
                    <span>Descuento</span>
                    <span className={styles.campoPeso}>
                      <span aria-hidden="true">$</span>
                      <input inputMode="decimal" value={descuento} placeholder="0" onChange={(e) => setDescuento(e.target.value.replace(/[^\d.,]/g, ''))} />
                    </span>
                  </label>
                  <label className={styles.campo}>
                    <span>Propina</span>
                    <span className={styles.campoPeso}>
                      <span aria-hidden="true">$</span>
                      <input inputMode="decimal" value={propina} placeholder="0" onChange={(e) => setPropina(e.target.value.replace(/[^\d.,]/g, ''))} />
                    </span>
                  </label>
                </div>
                {fidelizacion && (
                  <div className={styles.puntos}>
                    <label className={styles.campo}>
                      <span>Canjear puntos (tiene {puntosCliente})</span>
                      <span className={styles.campoPeso}>
                        <input inputMode="numeric" value={canjeTxt} placeholder="0" onChange={(e) => setCanjeTxt(e.target.value.replace(/\D/g, ''))} />
                        <span aria-hidden="true">pts</span>
                      </span>
                    </label>
                    <button type="button" className={styles.textoBtn} onClick={() => setCanjeTxt(String(maxCanje))} disabled={maxCanje <= 0}>
                      Usar {maxCanje} ({money(calcularDescuentoPorPuntos(maxCanje, config))})
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Productos en el mismo cobro */}
        {!conPase && (
          <div className={styles.plegable}>
            <button
              type="button"
              className={styles.plegableBoton}
              aria-expanded={productosAbiertos}
              onClick={() => setProductosAbiertos((v) => !v)}
            >
              <span>
                <strong>Sumar productos</strong>
                {productos.length > 0 && (
                  <span className={styles.plegableResumen}>
                    {productos.reduce((s, p) => s + p.cantidad, 0)} en total · {money(cuenta.productos)}
                  </span>
                )}
              </span>
              <Icono nombre={productosAbiertos ? 'chevronUp' : 'chevronDown'} size={18} />
            </button>
            {productosAbiertos && (
              <div className={styles.plegableCuerpo}>
                {catalogo === null ? (
                  <Skeleton height="44px" />
                ) : catalogo.length === 0 ? (
                  <p className={styles.vacio}>No hay productos con stock.</p>
                ) : (
                  <ComboBox
                    key={productos.length}
                    options={catalogo.map((p) => ({ id: p.id, nombre: p.nombre, detalle: `${money(p.precio)} · quedan ${p.stock}` }))}
                    secondary="detalle"
                    placeholder="Elegir producto..."
                    searchPlaceholder="Buscar producto..."
                    allowClear={false}
                    onSelect={sumarProducto}
                  />
                )}
                {productos.length > 0 && (
                  <ul className={styles.productos}>
                    {productos.map((p) => (
                      <li key={p.productoId}>
                        <span className={styles.productoNombre}>{p.nombre}</span>
                        <span className={styles.cantidad}>
                          <button type="button" onClick={() => moverCantidad(p.productoId, -1)} aria-label={`Uno menos de ${p.nombre}`}>
                            <Icono nombre={p.cantidad === 1 ? 'trash' : 'minus'} size={15} />
                          </button>
                          <span aria-live="polite">{p.cantidad}</span>
                          <button type="button" onClick={() => moverCantidad(p.productoId, 1)} disabled={p.cantidad >= p.stock} aria-label={`Uno más de ${p.nombre}`}>
                            <Icono nombre="plus" size={15} />
                          </button>
                        </span>
                        <span className={styles.productoMonto}>{money(p.precio * p.cantidad)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Pie fijo: el total y el botón */}
      <div className={styles.pie}>
        {!conPase && (cuenta.productos > 0 || cuenta.propina > 0 || cuenta.descuento > 0 || cuenta.canje > 0) && (
          <dl className={styles.desglose}>
            <div><dt>Servicio</dt><dd>{money(cuenta.servicio)}</dd></div>
            {cuenta.productos > 0 && <div><dt>Productos</dt><dd>{money(cuenta.productos)}</dd></div>}
            {cuenta.propina > 0 && <div><dt>Propina</dt><dd>{money(cuenta.propina)}</dd></div>}
          </dl>
        )}
        {puntosGanados > 0 && !conPase && (
          <p className={styles.pieNota}>{turno.cliente?.nombre} suma {puntosGanados} puntos</p>
        )}
        <div className={styles.pieBotones}>
          {productos.length === 0 && !conPase && (
            <Button type="button" variant="ghost" className={styles.debeBtn} onClick={quedaDebiendo} disabled={ocupado || cuenta.servicio <= 0}>
              Queda debiendo
            </Button>
          )}
          <Button type="submit" size="lg" className={styles.cobrarBtn} disabled={!listo}>
            {ocupado
              ? 'Cobrando...'
              : conPase
                ? 'Descontar sesión'
                : `Cobrar ${money(cuenta.total)}`}
          </Button>
        </div>
      </div>
    </form>
  );
}

// ─── Paso 3: listo ──────────────────────────────────────────────────────
function Listo({ hecho, turno, hayMas, onOtro, onCerrar }) {
  const [deshaciendo, setDeshaciendo] = useState(false);
  const deshacer = async () => {
    setDeshaciendo(true);
    const ok = hecho.pagoId ? await deshacerCobro(hecho.pagoId) : await deshacerFiado(hecho.turnoId);
    setDeshaciendo(false);
    if (ok) onCerrar();
  };
  const titulo =
    hecho.tipo === 'debe'
      ? `Anotado: debe ${money(hecho.total)}`
      : hecho.tipo === 'pase'
        ? 'Sesión descontada'
        : `Cobrado ${money(hecho.total)}`;
  const detalle =
    hecho.tipo === 'debe'
      ? `${turno.cliente?.nombre} queda anotado en Fiado`
      : `${turno.cliente?.nombre} · ${METODO_NOMBRE[hecho.metodo] || hecho.metodo}`;
  return (
    <div className={styles.listo} role="status">
      <span className={hecho.tipo === 'debe' ? styles.listoMarcaAviso : styles.listoMarca}>
        <Icono nombre={hecho.tipo === 'debe' ? 'clock' : 'check'} size={28} strokeWidth={2.5} />
      </span>
      <p className={styles.listoTitulo}>{titulo}</p>
      <p className={styles.listoDetalle}>{detalle}</p>
      <div className={styles.listoBotones}>
        {hayMas && <Button onClick={onOtro}>Cobrar otro</Button>}
        {hecho.pagoId && (
          <Link href={`/comprobante/${hecho.pagoId}`} className={styles.listoLink} onClick={onCerrar}>
            <Icono nombre="receipt" size={16} /> Ver comprobante
          </Link>
        )}
        <Button variant={hayMas ? 'ghost' : 'primary'} onClick={onCerrar} autoFocus={!hayMas} disabled={deshaciendo}>Listo</Button>
        <Button variant="ghost" onClick={deshacer} disabled={deshaciendo}>{deshaciendo ? 'Deshaciendo...' : 'Deshacer'}</Button>
      </div>
    </div>
  );
}

// ─── El panel ───────────────────────────────────────────────────────────
export default function CobroRapido() {
  const [abierto, setAbierto] = useState(false);
  const [paso, setPaso] = useState('elegir'); // elegir | sinTurno | cobrar | listo
  const [turno, setTurno] = useState(null);
  const [desdeLista, setDesdeLista] = useState(false);
  const [hecho, setHecho] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [vuelta, setVuelta] = useState(0);

  useEffect(
    () =>
      escucharAbrirCobro(({ turno: t }) => {
        configCache = null; // la config pudo cambiar desde la última vez
        setHecho(null);
        setTurno(t || null);
        setDesdeLista(!t);
        setPaso(t ? 'cobrar' : 'elegir');
        setVuelta((v) => v + 1);
        setAbierto(true);
      }),
    []
  );

  const cerrar = useCallback(() => {
    if (!ocupado) setAbierto(false);
  }, [ocupado]);

  const titulo =
    paso === 'cobrar' || paso === 'listo'
      ? `Cobrar a ${turno?.cliente?.nombre || 'cliente'}`
      : paso === 'sinTurno'
        ? 'Vino sin turno'
        : 'Cobrar';

  const subtitulo =
    (paso === 'cobrar' || paso === 'listo') && turno
      ? `${turno.servicio?.nombre}${turno.id ? ` · ${cuandoFue(turno.fecha)}` : ' · sin turno'}`
      : paso === 'elegir'
        ? 'Elegí el turno que vas a cobrar'
        : 'Cliente y servicio';

  const puedeVolver = (paso === 'cobrar' && desdeLista) || paso === 'sinTurno';

  return (
    <Dialog.Root open={abierto} onOpenChange={(v) => (v ? setAbierto(true) : cerrar())}>
      <Dialog.Portal>
        <Dialog.Backdrop className={styles.fondo} />
        <Dialog.Popup className={styles.panel} aria-describedby={undefined}>
          <header className={styles.cabecera}>
            {puedeVolver && (
              <button
                type="button"
                className={styles.iconoBtn}
                onClick={() => setPaso('elegir')}
                disabled={ocupado}
                aria-label="Volver a la lista"
              >
                <Icono nombre="arrowLeft" size={20} />
              </button>
            )}
            <div className={styles.cabeceraTexto}>
              <Dialog.Title className={styles.titulo}>{titulo}</Dialog.Title>
              <p className={styles.subtitulo}>{subtitulo}</p>
            </div>
            <Dialog.Close className={styles.iconoBtn} aria-label="Cerrar" disabled={ocupado}>
              <Icono nombre="x" size={20} />
            </Dialog.Close>
          </header>

          {paso === 'elegir' && (
            <ElegirTurno
              key={`l${vuelta}`}
              onElegir={(t) => { setTurno(t); setPaso('cobrar'); }}
              onSinTurno={() => setPaso('sinTurno')}
            />
          )}
          {paso === 'sinTurno' && (
            <SinTurno onSeguir={(t) => { setTurno(t); setDesdeLista(true); setPaso('cobrar'); }} />
          )}
          {paso === 'cobrar' && turno && (
            <Cobrar
              key={`c${vuelta}-${turno.id ?? 'sin'}-${turno.cliente?.id}`}
              turno={turno}
              ocupado={ocupado}
              setOcupado={setOcupado}
              onHecho={(h) => {
                setHecho(h);
                setPaso('listo');
                avisarCobroHecho({ turnoId: h.turnoId, tipo: h.tipo });
              }}
            />
          )}
          {paso === 'listo' && hecho && turno && (
            <Listo
              hecho={hecho}
              turno={turno}
              hayMas={desdeLista}
              onOtro={() => { setVuelta((v) => v + 1); setPaso('elegir'); }}
              onCerrar={() => setAbierto(false)}
            />
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
