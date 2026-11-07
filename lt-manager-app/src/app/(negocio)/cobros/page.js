'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Icono from '@/components/ui/Icono';
import Skeleton from '@/components/ui/Skeleton';
import EmptyState from '@/components/ui/EmptyState';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import MenuAcciones from '@/components/ui/MenuAcciones';
import ComboBox from '@/components/ui/ComboBox';
import { toast } from '@/lib/toast';
import { parseConfig } from '@/lib/negocioConfig';
import {
  calcularDescuentoPorPuntos,
  calcularPuntosGanados,
  calcularPuntosMaximosCanjeables,
} from '@/lib/puntos';
import styles from './cobros.module.css';
import { formatearMonto as money, METODO_NOMBRE as METODO_LABEL } from '@/lib/formato';
import { diaLegible, horaCorta as hora } from '@/lib/fecha';

const METODOS = ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA'];
const METODOS_COBRO = ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA', 'MIXTO'];
const METODOS_ABONO = ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA', 'MERCADO_PAGO'];
const METODO_ICONO = { EFECTIVO: 'cash', TARJETA: 'card', TRANSFERENCIA: 'bank', MERCADO_PAGO: 'bank' };

function saldoTurno(turno) {
  return Math.max(0, (turno?.servicio?.precio || 0) - (turno?.senia || 0));
}

function FilasEsqueleto({ filas = 4 }) {
  return (
    <ul className={styles.lista} aria-hidden="true">
      {Array.from({ length: filas }).map((_, i) => (
        <li key={i} className={`${styles.fila} ${styles.filaEsqueleto}`}>
          <div className={styles.filaTexto}>
            <Skeleton width="180px" height="16px" />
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

function CobroForm({ turnosPendientes, config, onSave, loading }) {
  const [form, setForm] = useState({
    turnoId: '',
    monto: '',
    metodo: 'EFECTIVO',
    propina: '',
    descuento: '',
    puntosCanje: '',
  });
  const [selectedTurno, setSelectedTurno] = useState(null);
  const [desglose, setDesglose] = useState([]);
  const [usarPase, setUsarPase] = useState(false);
  const [paseElegido, setPaseElegido] = useState('');
  const [pasesCliente, setPasesCliente] = useState([]);

  const handleTurnoChange = (turnoId) => {
    const turno = turnosPendientes.find((x) => x.id === Number(turnoId));
    setSelectedTurno(turno);
    setForm((prev) => ({
      ...prev,
      turnoId,
      monto: turno ? String(saldoTurno(turno)) : '',
      puntosCanje: '',
      metodo: 'EFECTIVO',
    }));
    setDesglose([]);
    setUsarPase(false);
    setPaseElegido('');
    if (turno?.cliente?.id) {
      fetch(`/api/pases?clienteId=${turno.cliente.id}`)
        .then((r) => r.json())
        .then((arr) => {
          const list = Array.isArray(arr)
            ? arr.filter((p) => p.vigente && (!p.servicioId || p.servicioId === turno.servicio?.id))
            : [];
          setPasesCliente(list);
        })
        .catch(() => setPasesCliente([]));
    } else {
      setPasesCliente([]);
    }
  };

  const updateDesglose = (i, campo, valor) => {
    setDesglose((prev) => prev.map((p, j) => (j === i ? { ...p, [campo]: valor } : p)));
  };

  const handleMetodoChange = (metodo) => {
    setForm({ ...form, metodo });
    if (metodo !== 'MIXTO') return;
    setDesglose((prev) => {
      if (prev.length > 0) return prev;
      const monto = montoNum || 0;
      const mitad = monto > 0 ? String(Math.round((monto / 2) * 100) / 100) : '';
      return [
        { metodo: 'EFECTIVO', monto: mitad },
        { metodo: 'TARJETA', monto: mitad },
      ];
    });
  };

  const fidelizacionActiva = Boolean(config?.fidelizacionActiva) && Boolean(selectedTurno?.cliente);
  const clientePuntos = Number(selectedTurno?.cliente?.puntos) || 0;
  const montoNum = Number(form.monto) || 0;
  const maxCanje = fidelizacionActiva
    ? calcularPuntosMaximosCanjeables(montoNum, clientePuntos, config)
    : 0;
  const canjeNum = Math.min(Math.max(0, Math.floor(Number(form.puntosCanje) || 0)), maxCanje);
  const descuentoCanje = canjeNum > 0 ? calcularDescuentoPorPuntos(canjeNum, config) : 0;
  const puntosGanados = fidelizacionActiva
    ? calcularPuntosGanados(Math.max(0, montoNum - descuentoCanje), config)
    : 0;

  const sumaDesglose = desglose.reduce((s, p) => s + (Number(p.monto) || 0), 0);
  const restaDesglose = Math.round((montoNum - sumaDesglose) * 100) / 100;
  const desgloseOk =
    form.metodo !== 'MIXTO' ||
    (desglose.filter((p) => Number(p.monto) > 0).length >= 2 && restaDesglose === 0);

  if (turnosPendientes.length === 0) {
    return (
      <div className={styles.form}>
        <EmptyState
          icono="check"
          titulo="No hay turnos sin cobrar"
          detalle="Todos los turnos pendientes ya tienen su cobro registrado."
        />
        <div className={styles.formActions}>
          <Button variant="secondary" type="button" onClick={() => onSave(null)}>
            Cerrar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (usarPase) {
          onSave({ turnoId: form.turnoId, paseId: Number(paseElegido) });
          return;
        }
        onSave({
          ...form,
          puntosCanje: canjeNum,
          desglose:
            form.metodo === 'MIXTO'
              ? desglose.filter(
                  (p) => p.metodo && p.monto !== '' && Number(p.monto) > 0
                )
              : undefined,
        });
      }}
      className={styles.form}
    >
      <div className={styles.formGroup}>
        <label className={styles.label}>Turno pendiente *</label>
        <ComboBox
          options={turnosPendientes.map((t) => ({
            id: t.id,
            nombre: t.cliente?.nombre,
            detalle: `${t.servicio?.nombre} · ${diaLegible(t.fecha)} ${hora(t.fecha)}`,
          }))}
          valueKey="id"
          labelKey="nombre"
          secondary="detalle"
          placeholder="Elegir turno sin cobrar..."
          searchPlaceholder="Buscar por cliente o servicio..."
          onSelect={(v) => handleTurnoChange(v)}
        />
      </div>

      {selectedTurno && (
        <>
          <div className={styles.saldoCaja}>
            <span className={styles.saldoCajaLabel}>Saldo del turno</span>
            <span className={styles.saldoCajaValor}>{money(saldoTurno(selectedTurno))}</span>
            {selectedTurno.senia > 0 && (
              <span className={styles.saldoCajaNota}>
                Precio {money(selectedTurno.servicio?.precio)} · seña {money(selectedTurno.senia)}
              </span>
            )}
          </div>

          {pasesCliente.length > 0 && (
            <div className={styles.pasesBox}>
              <button
                type="button"
                className={`${styles.pasesToggle} ${usarPase ? styles.pasesToggleOn : ''}`}
                onClick={() => { setUsarPase((v) => !v); setPaseElegido(''); }}
              >
                <Icono nombre="gift" size={16} /> {usarPase ? 'Quitar pase' : 'Cobrar con pase de sesiones'}
              </button>
              {usarPase && (
                <div className={styles.pasesList}>
                  <span className={styles.mixtoHint}>Elegí el pase a descontar ({pasesCliente.length} disponible{pasesCliente.length !== 1 ? 's' : ''})</span>
                  {pasesCliente.map((p) => (
                    <label key={p.id} className={paseElegido === String(p.id) ? styles.paseItemOn : styles.paseItem}>
                      <input
                        type="radio"
                        name="pase"
                        checked={paseElegido === String(p.id)}
                        onChange={() => setPaseElegido(String(p.id))}
                      />
                      <span className={styles.paseItemNombre}>{p.nombre}</span>
                      <span className={styles.paseItemSaldo}>{p.saldo} sesión{p.saldo !== 1 ? 'es' : ''}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {!usarPase && (
            <>
          <div className={styles.row}>
            <Input
              label="Monto a cobrar ($) *"
              name="monto"
              type="number"
              inputMode="decimal"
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
              inputMode="decimal"
              min="0"
              step="0.01"
              value={form.descuento || ''}
              onChange={(e) => setForm({ ...form, descuento: e.target.value })}
              placeholder="Precio amigo"
            />
          </div>

          {fidelizacionActiva && (
            <div className={styles.puntosBox}>
              <div className={styles.puntosBoxHead}>
                <span className={styles.puntosBoxTitulo}>
                  Puntos de {selectedTurno.cliente?.nombre}
                </span>
                <span className={styles.puntosBoxSaldo}>{clientePuntos} pts</span>
              </div>
              <div className={styles.puntosBoxRow}>
                <Input
                  label="Canjear puntos"
                  name="puntosCanje"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max={maxCanje}
                  value={form.puntosCanje || ''}
                  onChange={(e) => setForm({ ...form, puntosCanje: e.target.value })}
                  placeholder="0"
                />
                <button
                  type="button"
                  className={styles.puntosMaxBtn}
                  onClick={() => setForm({ ...form, puntosCanje: String(maxCanje) })}
                  disabled={maxCanje <= 0}
                >
                  Usar máximo
                </button>
              </div>
              <div className={styles.puntosBoxFoot}>
                {descuentoCanje > 0
                  ? `Descuento por canje: ${money(descuentoCanje)}`
                  : maxCanje > 0
                    ? `Hasta ${maxCanje} pts canjeables (${money(calcularDescuentoPorPuntos(maxCanje, config))})`
                    : 'Sin puntos canjeables para este monto'}
                {puntosGanados > 0 && <> · Va a sumar {puntosGanados} pts</>}
              </div>
            </div>
          )}

          <Input
            label="Propina ($)"
            name="propina"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={form.propina || ''}
            onChange={(e) => setForm({ ...form, propina: e.target.value })}
          />

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="metodo">Método de pago *</label>
            <select
              id="metodo"
              name="metodo"
              value={form.metodo}
              onChange={(e) => handleMetodoChange(e.target.value)}
              required
              className={styles.select}
            >
              {METODOS_COBRO.map((m) => (
                <option key={m} value={m}>{METODO_LABEL[m]}</option>
              ))}
            </select>
          </div>

          {form.metodo === 'MIXTO' && (
            <div className={styles.mixtoBox}>
              <div className={styles.mixtoHead}>
                <span className={styles.mixtoTitulo}>Dividir pago</span>
                <span className={styles.mixtoHint}>suma = total</span>
              </div>
              <div className={styles.mixtoRows}>
                {desglose.map((p, i) => (
                  <div key={i} className={styles.mixtoRow}>
                    <select
                      value={p.metodo}
                      onChange={(e) => updateDesglose(i, 'metodo', e.target.value)}
                      className={styles.mixtoMetodo}
                      aria-label={`Método del tramo ${i + 1}`}
                    >
                      {METODOS.map((m) => (
                        <option key={m} value={m}>{METODO_LABEL[m]}</option>
                      ))}
                    </select>
                    <Input
                      label={`Monto tramo ${i + 1} ($) *`}
                      name={`montoDesglose${i}`}
                      type="number"
                      inputMode="decimal"
                      min="0.01"
                      step="0.01"
                      value={p.monto}
                      onChange={(e) => updateDesglose(i, 'monto', e.target.value)}
                      className={styles.mixtoMonto}
                    />
                    <button
                      type="button"
                      className={styles.mixtoQuitar}
                      onClick={() =>
                        setDesglose((prev) => (prev.length > 2 ? prev.filter((_, j) => j !== i) : prev))
                      }
                      aria-label={`Quitar tramo ${i + 1}`}
                      disabled={desglose.length <= 2}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className={styles.mixtoAdd}
                onClick={() => setDesglose((prev) => [...prev, { metodo: 'EFECTIVO', monto: '' }])}
              >
                + Agregar método
              </button>
              <div
                className={`${styles.mixtoSuma} ${
                  desgloseOk ? styles.mixtoSumaOk : styles.mixtoSumaError
                }`}
              >
                {desglose.filter((p) => Number(p.monto) > 0).length < 2
                  ? 'Elegí al menos 2 métodos con monto'
                  : restaDesglose === 0
                    ? `Suma correcta: ${money(sumaDesglose)}`
                    : restaDesglose > 0
                      ? `Falta ${money(restaDesglose)} para llegar al total`
                      : `Sobra ${money(-restaDesglose)} respecto al total`}
              </div>
            </div>
          )}
            </>
          )}
        </>
      )}

      <div className={styles.formActions}>
        <Button variant="secondary" type="button" onClick={() => onSave(null)}>
          Cancelar
        </Button>
        <Button type="submit" disabled={loading || !form.turnoId || (usarPase ? !paseElegido : !desgloseOk)}>
          {loading ? 'Registrando...' : usarPase && paseElegido ? 'Descontar sesión' : 'Registrar cobro'}
        </Button>
      </div>
    </form>
  );
}

function AbonoForm({ deuda, onSave, onCancel, loading }) {
  const [monto, setMonto] = useState('');
  const [metodo, setMetodo] = useState('EFECTIVO');

  const saldo = Number(deuda.saldo) || 0;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(deuda.id, Number(monto), metodo);
      }}
      className={styles.form}
    >
      <div className={styles.saldoCaja}>
        <span className={styles.saldoCajaLabel}>{deuda.cliente?.nombre}</span>
        <span className={styles.saldoCajaValor}>{money(saldo)}</span>
        <span className={styles.saldoCajaNota}>
          {deuda.turno?.servicio?.nombre || deuda.concepto} · debe {money(deuda.total)} en total
        </span>
      </div>

      <div className={styles.formGroup}>
        <Input
          label="Monto a abonar ($) *"
          name="monto"
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          max={saldo}
          value={monto}
          onChange={(e) => setMonto(e.target.value)}
          placeholder={String(saldo)}
          required
          autoFocus
        />
        <div className={styles.rapido}>
          <button type="button" className={styles.chipAccion} onClick={() => setMonto(String(Math.round(saldo / 2)))}>
            Mitad
          </button>
          <button type="button" className={styles.chipAccion} onClick={() => setMonto(String(saldo))}>
            Saldo completo
          </button>
        </div>
      </div>

      <div className={styles.formGroup}>
        <label className={styles.label} htmlFor="metodoAbono">Método *</label>
        <select
          id="metodoAbono"
          name="metodoAbono"
          value={metodo}
          onChange={(e) => setMetodo(e.target.value)}
          className={styles.select}
        >
          {METODOS_ABONO.map((m) => (
            <option key={m} value={m}>{METODO_LABEL[m]}</option>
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
        <ComboBox
          options={clientes.map((c) => ({ id: c.id, nombre: c.nombre, telefono: c.telefono }))}
          valueKey="id"
          labelKey="nombre"
          secondary="telefono"
          placeholder="Elegir cliente..."
          searchPlaceholder="Buscar cliente..."
          onSelect={(v) => setForm({ ...form, clienteId: v })}
        />
      </div>
      <div className={styles.formGroup}>
        <Input
          label="Concepto *"
          name="concepto"
          value={form.concepto}
          onChange={(e) => setForm({ ...form, concepto: e.target.value })}
          placeholder="Ej: venta fiada, arreglo, etc."
          required
        />
      </div>
      <div className={styles.formGroup}>
        <Input
          label="Total ($) *"
          name="total"
          type="number"
          inputMode="decimal"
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

function VenderPaseForm({ clientes, onSave, onCancel, loading }) {
  const [form, setForm] = useState({
    clienteId: '',
    nombre: '',
    servicioId: '',
    precioTotal: '',
    cantidadTotal: '4',
    vigenciaDias: '',
  });
  const [servicios, setServicios] = useState([]);

  useEffect(() => {
    fetch('/api/servicios')
      .then((r) => r.json())
      .then((d) => setServicios(Array.isArray(d) ? d : []))
      .catch(() => setServicios([]));
  }, []);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({
          clienteId: Number(form.clienteId),
          nombre: form.nombre,
          servicioId: form.servicioId ? Number(form.servicioId) : null,
          precioTotal: Number(form.precioTotal),
          cantidadTotal: Number(form.cantidadTotal),
          vigenciaDias: form.vigenciaDias ? Number(form.vigenciaDias) : null,
        });
      }}
      className={styles.form}
    >
      <div className={styles.formGroup}>
        <label className={styles.label}>Cliente *</label>
        <ComboBox
          options={clientes.map((c) => ({ id: c.id, nombre: c.nombre, telefono: c.telefono }))}
          valueKey="id"
          labelKey="nombre"
          secondary="telefono"
          placeholder="Elegir cliente..."
          searchPlaceholder="Buscar cliente..."
          onSelect={(v) => setForm({ ...form, clienteId: v })}
        />
      </div>
      <div className={styles.row}>
        <Input
          label="Nombre del pase"
          name="nombre"
          value={form.nombre}
          onChange={(e) => setForm({ ...form, nombre: e.target.value })}
          placeholder="Pase de sesiones"
        />
        <Input
          label="Precio total ($) *"
          name="precioTotal"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={form.precioTotal}
          onChange={(e) => setForm({ ...form, precioTotal: e.target.value })}
          required
        />
      </div>
      <div className={styles.row}>
        <Input
          label="Cantidad de sesiones *"
          name="cantidadTotal"
          type="number"
          inputMode="numeric"
          min="1"
          step="1"
          value={form.cantidadTotal}
          onChange={(e) => setForm({ ...form, cantidadTotal: e.target.value })}
          required
        />
        <Input
          label="Vigencia (días)"
          name="vigenciaDias"
          type="number"
          inputMode="numeric"
          min="1"
          step="1"
          value={form.vigenciaDias}
          onChange={(e) => setForm({ ...form, vigenciaDias: e.target.value })}
          placeholder="Sin vencimiento"
        />
      </div>
      <div className={styles.formGroup}>
        <label className={styles.label}>Servicio (opcional)</label>
        <ComboBox
          options={[{ id: '', nombre: 'Cualquier servicio' }, ...servicios.map((s) => ({ id: s.id, nombre: s.nombre }))]}
          valueKey="id"
          labelKey="nombre"
          placeholder="Elegir servicio..."
          searchPlaceholder="Buscar servicio..."
          onSelect={(v) => setForm({ ...form, servicioId: v })}
        />
      </div>
      <div className={styles.formActions}>
        <Button variant="secondary" type="button" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={loading || !form.clienteId || !form.precioTotal || Number(form.cantidadTotal) < 1}>
          {loading ? 'Guardando...' : 'Vender pase'}
        </Button>
      </div>
    </form>
  );
}

export default function CobrosPage() {
  const [pagos, setPagos] = useState([]);
  const [turnosPendientes, setTurnosPendientes] = useState([]);
  const [deudores, setDeudores] = useState([]);
  const [deudas, setDeudas] = useState([]);
  const [totalPendiente, setTotalPendiente] = useState(0);
  const [clientes, setClientes] = useState([]);
  const [config, setConfig] = useState(null);
  const [tab, setTab] = useState('porCobrar');
  const [tabInicial, setTabInicial] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cobrandoId, setCobrandoId] = useState(null);
  const [expressMetodo, setExpressMetodo] = useState('EFECTIVO');
  const [showModal, setShowModal] = useState(false);
  const [showAbonar, setShowAbonar] = useState(false);
  const [abonarDeuda, setAbonarDeuda] = useState(null);
  const [showNuevaDeuda, setShowNuevaDeuda] = useState(false);
  const [confirmDeuda, setConfirmDeuda] = useState(null);
  const [showPase, setShowPase] = useState(false);

  const fetchPagos = useCallback(async () => {
    const res = await fetch('/api/cobros');
    const data = await res.json().catch(() => []);
    setPagos(Array.isArray(data) ? data : []);
  }, []);

  const fetchTurnos = useCallback(async () => {
    const res = await fetch('/api/turnos');
    const all = await res.json().catch(() => []);
    const lista = Array.isArray(all) ? all : [];
    setTurnosPendientes(lista.filter((t) => !t.pago && t.estado === 'PENDIENTE'));
    setDeudores(lista.filter((t) => t.estado === 'FALTA_PAGAR'));
  }, []);

  const fetchDeudas = useCallback(async () => {
    const res = await fetch('/api/deudas');
    const data = await res.json().catch(() => ({}));
    setDeudas(Array.isArray(data.deudas) ? data.deudas : []);
    setTotalPendiente(Number(data.totalPendiente) || 0);
  }, []);

  const fetchClientes = useCallback(async () => {
    const res = await fetch('/api/clientes');
    const data = await res.json().catch(() => []);
    setClientes(Array.isArray(data) ? data : []);
  }, []);

  const fetchConfig = useCallback(async () => {
    const res = await fetch('/api/negocios/activo');
    const data = await res.json().catch(() => ({}));
    if (res.ok) setConfig(parseConfig(data.negocio?.config));
  }, []);

  const recargar = useCallback(async () => {
    await Promise.all([fetchPagos(), fetchTurnos(), fetchDeudas()]);
  }, [fetchPagos, fetchTurnos, fetchDeudas]);

  useEffect(() => {
    (async () => {
      await recargar();
      setLoading(false);
    })();
    fetchClientes();
    fetchConfig();
  }, [recargar, fetchClientes, fetchConfig]);

  const pendientes = useMemo(
    () => [...turnosPendientes].sort((a, b) => new Date(a.fecha) - new Date(b.fecha)),
    [turnosPendientes]
  );

  const deudasAbiertas = useMemo(() => deudas.filter((d) => d.estado === 'ABIERTA'), [deudas]);

  const turnosSinCuenta = useMemo(
    () =>
      deudores.filter(
        (t) => !deudas.some((d) => Number(d.turnoId) === t.id && d.estado === 'ABIERTA')
      ),
    [deudores, deudas]
  );

  const porCobrarTotal = useMemo(
    () => pendientes.reduce((acc, t) => acc + saldoTurno(t), 0),
    [pendientes]
  );

  const totalDeben = useMemo(
    () =>
      totalPendiente +
      turnosSinCuenta.reduce((acc, t) => acc + (t.servicio?.precio || 0), 0),
    [totalPendiente, turnosSinCuenta]
  );

  const pagosHoy = useMemo(
    () => pagos.filter((p) => new Date(p.fecha).toDateString() === new Date().toDateString()),
    [pagos]
  );
  const cobradoHoy = pagosHoy.reduce((acc, p) => acc + Number(p.monto || 0), 0);
  const propinasHoy = pagosHoy.reduce((acc, p) => acc + Number(p.propina || 0), 0);
  const totalCobrado = pagos.reduce((acc, p) => acc + Number(p.monto || 0), 0);

  useEffect(() => {
    if (loading || tabInicial) return;
    if (pendientes.length === 0 && deudasAbiertas.length > 0) setTab('deben');
    setTabInicial(true);
  }, [loading, tabInicial, pendientes.length, deudasAbiertas.length]);

  const avisoTarjeta = (data) => {
    const completa = data?.sellos?.find((s) => s.completada);
    if (completa) {
      toast.success(`Tarjeta completa: ${completa.nombre} → ${completa.recompensa}`, { duration: 6000 });
    }
  };

  const handleSave = async (form) => {
    if (!form) {
      setShowModal(false);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/cobros', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo registrar el cobro');
      await recargar();
      setShowModal(false);
      toast.success(
        form.paseId
          ? `Sesión descontada del pase de ${data.turno?.cliente?.nombre || 'cliente'}`
          : `Cobro registrado: ${money(form.monto)}`
      );
      avisoTarjeta(data);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const venderPase = async (form) => {
    if (!form) {
      setShowPase(false);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/pases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo vender el pase');
      setShowPase(false);
      toast.success(`Pase vendido por ${money(data.precioTotal)} · ${data.cantidadTotal} sesiones`);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const marcarDebe = async (t) => {
    try {
      const res = await fetch('/api/cobros', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turnoId: t.id, accion: 'FALTA_PAGAR' }),
      });
      if (!res.ok) throw new Error('No se pudo marcar la deuda');
      await recargar();
      toast.info(`${t.cliente?.nombre} quedó anotado en Te deben.`);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const volverAPorCobrar = async (t) => {
    try {
      const res = await fetch('/api/cobros', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turnoId: t.id, accion: 'CANCELAR_DEUDA' }),
      });
      if (!res.ok) throw new Error('No se pudo actualizar el turno');
      await recargar();
      toast.info(`El turno de ${t.cliente?.nombre} volvió a Por cobrar.`);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const abonar = async (deudaId, monto, metodo) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/deudas/${deudaId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ monto, metodo }),
      });
      if (!res.ok) throw new Error('No se pudo registrar el abono');
      await fetchDeudas();
      setShowAbonar(false);
      setAbonarDeuda(null);
      toast.success(`Abono registrado: ${money(monto)}`);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const cobrarDeuda = async () => {
    const d = confirmDeuda;
    if (!d) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/deudas/${d.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'PAGAR' }),
      });
      if (!res.ok) throw new Error('No se pudo cobrar la deuda');
      await fetchDeudas();
      setConfirmDeuda(null);
      toast.success(`Cobrado: ${money(d.saldo)} de ${d.cliente?.nombre}`);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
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
      if (!res.ok) throw new Error('No se pudo crear la deuda');
      setShowNuevaDeuda(false);
      await fetchDeudas();
      toast.success('Deuda anotada.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const cobrarExpress = async (t, metodo = expressMetodo) => {
    setCobrandoId(t.id);
    const saldo = saldoTurno(t);
    try {
      const res = await fetch('/api/cobros', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turnoId: t.id, monto: saldo, metodo, propina: 0, descuento: 0 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo cobrar');
      await recargar();
      toast.success(`Cobrado ${money(saldo)} de ${t.cliente?.nombre} (${METODO_LABEL[metodo]}).`);
      avisoTarjeta(data);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setCobrandoId(null);
    }
  };

  const generarLinkPago = async (t, destino = 'abrir') => {
    setCobrandoId(t.id);
    try {
      const res = await fetch('/api/cobros/mp-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turnoId: t.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.motivo === 'SIN_CONFIGURAR'
            ? 'MercadoPago todavía no está configurado.'
            : 'No se pudo generar el link de pago'
        );
      }
      if (destino === 'whatsapp' && t.cliente?.telefono) {
        const texto = data.mensajeWhatsApp || data.init_point;
        window.open(`https://wa.me/${t.cliente.telefono.replace(/\D/g, '')}?text=${encodeURIComponent(texto)}`, '_blank');
      } else {
        window.open(data.init_point, '_blank');
      }
    } catch (error) {
      toast.info(error.message, { duration: 5000 });
    } finally {
      setCobrandoId(null);
    }
  };

  const accionesTurno = (t) => [
    { id: 'link', label: 'Abrir link de pago', icono: 'link', onClick: () => generarLinkPago(t, 'abrir') },
    {
      id: 'wa',
      label: 'Link por WhatsApp',
      icono: 'whatsapp',
      oculto: !t.cliente?.telefono,
      onClick: () => generarLinkPago(t, 'whatsapp'),
    },
    { id: 'debe', label: 'Marcar que debe', icono: 'fileText', onClick: () => marcarDebe(t) },
  ];

  const segmentos = [
    { id: 'porCobrar', label: 'Por cobrar', count: pendientes.length },
    { id: 'deben', label: 'Te deben', count: deudasAbiertas.length + turnosSinCuenta.length },
    { id: 'cobrados', label: 'Cobrados', count: pagos.length },
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        title="Cobros"
        subtitle="Registrá lo que cobrás y seguí lo que quedó pendiente."
        action={
          <div className={styles.headerActions}>
            <Button variant="secondary" onClick={() => setShowPase(true)}>
              <Icono nombre="gift" size={16} /> Vender pase
            </Button>
            <Button variant="secondary" onClick={() => setShowNuevaDeuda(true)}>
              Nueva deuda
            </Button>
            <Button onClick={() => setShowModal(true)}>Registrar cobro</Button>
          </div>
        }
      />

      {loading ? (
        <div className={styles.kpis} aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className={styles.kpi}>
              <Skeleton width="90px" height="13px" />
              <div style={{ marginTop: 'var(--sp-2)' }}>
                <Skeleton width="130px" height="26px" />
              </div>
              <div style={{ marginTop: 'var(--sp-2)' }}>
                <Skeleton width="110px" height="12px" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.kpis}>
          <div className={styles.kpi}>
            <span className={styles.kpiLabel}>Cobrado hoy</span>
            <span className={`${styles.kpiValor} ${styles.kpiValorOk}`}>{money(cobradoHoy)}</span>
            <span className={styles.kpiSub}>
              {pagosHoy.length === 0
                ? 'Todavía no cobraste nada hoy'
                : `${pagosHoy.length} cobro${pagosHoy.length === 1 ? '' : 's'}${
                    propinasHoy > 0 ? ` · ${money(propinasHoy)} de propina` : ''
                  }`}
            </span>
          </div>
          <div className={styles.kpi}>
            <span className={styles.kpiLabel}>Por cobrar</span>
            <span className={styles.kpiValor}>{money(porCobrarTotal)}</span>
            <span className={styles.kpiSub}>
              {pendientes.length === 0
                ? 'Ningún turno esperando cobro'
                : `${pendientes.length} turno${pendientes.length === 1 ? '' : 's'} listo${
                    pendientes.length === 1 ? '' : 's'
                  } para cobrar`}
            </span>
          </div>
          <div className={styles.kpi}>
            <span className={styles.kpiLabel}>Te deben</span>
            <span className={`${styles.kpiValor} ${styles.kpiValorAviso}`}>{money(totalDeben)}</span>
            <span className={styles.kpiSub}>
              {deudasAbiertas.length + turnosSinCuenta.length === 0
                ? 'Libreta al día'
                : `${deudasAbiertas.length} cuenta${deudasAbiertas.length === 1 ? '' : 's'} en la libreta`}
            </span>
          </div>
        </div>
      )}

      <div className={styles.segmentos} role="group" aria-label="Secciones de Cobros">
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
      ) : tab === 'porCobrar' ? (
        <div>
          {pendientes.length === 0 ? (
            <div className={styles.vacio}>
              <EmptyState
                icono="check"
                titulo="No hay turnos sin cobrar"
                detalle="Cuando termine un turno y quede pendiente de pago, aparece acá para cobrarlo en un toque."
              />
            </div>
          ) : (
            <>
              <div className={styles.metodoBar}>
                <span className={styles.metodoLabel}>Cobrar con</span>
                <div className={styles.metodoBotones}>
                  {METODOS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={expressMetodo === m}
                      className={`${styles.metodoBtn} ${expressMetodo === m ? styles.metodoBtnActivo : ''}`}
                      onClick={() => setExpressMetodo(m)}
                    >
                      <Icono nombre={METODO_ICONO[m]} size={15} />
                      {METODO_LABEL[m]}
                    </button>
                  ))}
                </div>
              </div>
              <ul className={styles.lista}>
                <li className={styles.listaResumen}>
                  {pendientes.length} turno{pendientes.length === 1 ? '' : 's'} sin cobrar ·{' '}
                  {money(porCobrarTotal)}
                </li>
                {pendientes.map((t) => (
                  <li key={t.id} className={`${styles.fila} ${styles.filaPorCobrar}`}>
                    <div className={styles.filaTexto}>
                      <span className={styles.filaNombre}>{t.cliente?.nombre}</span>
                      <span className={styles.filaSub}>{t.servicio?.nombre}</span>
                      <span className={styles.filaMeta}>
                        {diaLegible(t.fecha)} {hora(t.fecha)}
                        {t.senia > 0 && ` · Seña ${money(t.senia)}`}
                      </span>
                    </div>
                    <div className={styles.filaMonto}>
                      <span className={styles.montoValor}>{money(saldoTurno(t))}</span>
                      {t.senia > 0 && (
                        <span className={styles.filaMontoNota}>
                          de {money(t.servicio?.precio)}
                        </span>
                      )}
                    </div>
                    <div className={styles.filaAcciones}>
                      <Button size="sm" onClick={() => cobrarExpress(t)} disabled={cobrandoId === t.id}>
                        {cobrandoId === t.id ? 'Cobrando...' : (
                          <>
                            Cobrar
                            <span className={styles.btnMetodo}> {METODO_LABEL[expressMetodo]}</span>
                          </>
                        )}
                      </Button>
                      <MenuAcciones
                        label={`Acciones del turno de ${t.cliente?.nombre}`}
                        items={accionesTurno(t)}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : tab === 'deben' ? (
        <div>
          {deudasAbiertas.length === 0 && turnosSinCuenta.length === 0 ? (
            <div className={styles.vacio}>
              <EmptyState
                icono="check"
                titulo="Nadie te debe nada"
                detalle="Cuando marques un turno como que debe, o anotes una deuda, la vas a ver acá con sus abonos."
              />
            </div>
          ) : (
            <ul className={styles.lista}>
              <li className={styles.listaResumen}>
                {deudasAbiertas.length + turnosSinCuenta.length} cuenta
                {deudasAbiertas.length + turnosSinCuenta.length === 1 ? '' : 's'} · {money(totalDeben)}{' '}
                por cobrar
              </li>
              {deudasAbiertas.map((d) => {
                const abonado = (d.abonos || []).reduce((acc, a) => acc + Number(a.monto || 0), 0);
                return (
                  <li key={`deuda-${d.id}`} className={`${styles.fila} ${styles.filaDebe}`}>
                    <div className={styles.filaTexto}>
                      <span className={styles.filaNombre}>{d.cliente?.nombre}</span>
                      <span className={styles.filaSub}>
                        {d.turno?.servicio?.nombre || d.concepto}
                      </span>
                      <span className={styles.filaMeta}>
                        Anotada el {diaLegible(d.creadoEn)}
                        {abonado > 0 && ` · Abonó ${money(abonado)}`}
                      </span>
                    </div>
                    <div className={styles.filaMonto}>
                      <span className={styles.montoValor}>{money(d.saldo)}</span>
                      <span className={styles.filaMontoNota}>de {money(d.total)}</span>
                    </div>
                    <div className={styles.filaAcciones}>
                      <Button
                        size="sm"
                        onClick={() => {
                          setAbonarDeuda(d);
                          setShowAbonar(true);
                        }}
                      >
                        Abonar
                      </Button>
                      <MenuAcciones
                        label={`Acciones de la deuda de ${d.cliente?.nombre}`}
                        items={[
                          {
                            id: 'cobrarTodo',
                            label: 'Cobrar todo',
                            icono: 'cash',
                            onClick: () => setConfirmDeuda(d),
                          },
                        ]}
                      />
                    </div>
                  </li>
                );
              })}
              {turnosSinCuenta.map((t) => (
                <li key={`turno-${t.id}`} className={`${styles.fila} ${styles.filaDebe}`}>
                  <div className={styles.filaTexto}>
                    <span className={styles.filaNombre}>{t.cliente?.nombre}</span>
                    <span className={styles.filaSub}>{t.servicio?.nombre}</span>
                    <span className={styles.filaMeta}>
                      {diaLegible(t.fecha)} · Turno marcado como debe
                    </span>
                  </div>
                  <div className={styles.filaMonto}>
                    <span className={styles.montoValor}>{money(t.servicio?.precio)}</span>
                  </div>
                  <div className={styles.filaAcciones}>
                    <Button variant="secondary" size="sm" onClick={() => volverAPorCobrar(t)}>
                      Volver a por cobrar
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div>
          {pagos.length === 0 ? (
            <div className={styles.vacio}>
              <EmptyState
                icono="receipt"
                titulo="Todavía no registraste cobros"
                detalle="Cada cobro de turno o venta del mostrador queda listado acá con su comprobante."
              />
            </div>
          ) : (
            <ul className={styles.lista}>
              <li className={styles.listaResumen}>
                {pagos.length} cobro{pagos.length === 1 ? '' : 's'} registrado
                {pagos.length === 1 ? '' : 's'} · {money(totalCobrado)}
              </li>
              {pagos.map((p) => (
                <li key={p.id} className={`${styles.fila} ${styles.filaCobrado}`}>
                  <div className={styles.filaTexto}>
                    <span className={styles.filaNombre}>{p.turno?.cliente?.nombre}</span>
                    <span className={styles.filaSub}>{p.turno?.servicio?.nombre}</span>
                    <span className={styles.filaMeta}>
                      {diaLegible(p.fecha)} {hora(p.fecha)} · {METODO_LABEL[p.metodo] || p.metodo}
                      {Number(p.propina) > 0 && ` · Propina ${money(p.propina)}`}
                      {Number(p.descuento) > 0 && ` · Descuento ${money(p.descuento)}`}
                    </span>
                  </div>
                  <div className={styles.filaMonto}>
                    <span className={styles.montoValor}>{money(p.monto)}</span>
                  </div>
                  <div className={styles.filaAcciones}>
                    <Link href={`/comprobante/${p.id}`} className={styles.comprobante}>
                      <Icono nombre="receipt" size={16} />
                      <span className={styles.comprobanteTexto}>Comprobante</span>
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {showModal && (
        <Modal title="Registrar cobro" onClose={() => setShowModal(false)}>
          <CobroForm
            turnosPendientes={pendientes}
            config={config}
            onSave={handleSave}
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

      {showPase && (
        <Modal title="Vender pase de sesiones" onClose={() => setShowPase(false)}>
          <VenderPaseForm
            clientes={clientes}
            onSave={venderPase}
            onCancel={() => setShowPase(false)}
            loading={saving}
          />
        </Modal>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmDeuda)}
        onClose={() => setConfirmDeuda(null)}
        onConfirm={cobrarDeuda}
        title="¿Cobrar toda la deuda?"
        description={
          confirmDeuda
            ? `Se registra el pago de ${money(confirmDeuda.saldo)} de ${confirmDeuda.cliente?.nombre} y la cuenta queda saldada.`
            : ''
        }
        confirmLabel="Cobrar todo"
        variant="primary"
        loading={saving}
      />
    </div>
  );
}
