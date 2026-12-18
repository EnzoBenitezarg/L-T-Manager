'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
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
import { abrirCobro, avisarCobroHecho, useCobroHecho } from '@/lib/cobroRapido';
import { deshacerCobro, deshacerFiado } from '@/lib/deshacer';
import { avisarCaja, useParametro } from '@/lib/accionesRapidas';
import { usePuede } from '@/components/layout/PanelContexto';
import styles from './cobros.module.css';
import { formatearMonto as money, METODO_NOMBRE as METODO_LABEL } from '@/lib/formato';
import { diaLegible, horaCorta as hora } from '@/lib/fecha';

const METODOS = ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA'];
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
          label="¿Cuánto te paga? ($) *"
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
  const ver = useSearchParams().get('ver');
  const conTurnos = usePuede()('turno');
  // Un comercio sin turnos entra directo al fiado.
  const tab = ver === 'cobrados' ? 'cobrados' : ver === 'fiado' || !conTurnos ? 'deben' : 'porCobrar';
  const [verProximos, setVerProximos] = useState(false);
  const [abonarCliente, setAbonarCliente] = useState(null);
  useParametro('abonar', (id) => setAbonarCliente(Number(id)));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cobrandoId, setCobrandoId] = useState(null);
  const [expressMetodo, setExpressMetodo] = useState('EFECTIVO');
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

  const recargar = useCallback(async () => {
    await Promise.all([fetchPagos(), fetchTurnos(), fetchDeudas()]);
  }, [fetchPagos, fetchTurnos, fetchDeudas]);

  // Cobrado desde el panel de cobro: la lista se pone al día sola.
  useCobroHecho(() => recargar());

  useEffect(() => {
    (async () => {
      await recargar();
      setLoading(false);
    })();
    fetchClientes();
  }, [recargar, fetchClientes]);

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

  // Lo de hoy (y lo que quedó de antes) se cobra ahora; lo que viene, aparte.
  const [deHoy, proximos] = useMemo(() => {
    const finDeHoy = new Date().setHours(23, 59, 59, 999);
    const yaEs = (t) => new Date(t.fecha).getTime() <= finDeHoy;
    return [pendientes.filter(yaEs), pendientes.filter((t) => !yaEs(t))];
  }, [pendientes]);

  const totalDeben = useMemo(
    () =>
      totalPendiente +
      turnosSinCuenta.reduce((acc, t) => acc + (t.servicio?.precio || 0), 0),
    [totalPendiente, turnosSinCuenta]
  );

  const totalCobrado = pagos.reduce((acc, p) => acc + Number(p.monto || 0), 0);

  // Desde la ficha del cliente: abre su fiado más viejo.
  useEffect(() => {
    if (loading || !abonarCliente) return;
    const deuda = deudasAbiertas.filter((d) => d.clienteId === abonarCliente).sort((a, b) => new Date(a.creadoEn) - new Date(b.creadoEn))[0];
    setAbonarCliente(null);
    if (!deuda) return;
    setAbonarDeuda(deuda);
    setShowAbonar(true);
  }, [loading, abonarCliente, deudasAbiertas]);

  const avisoTarjeta = (data) => {
    const completa = data?.sellos?.find((s) => s.completada);
    if (completa) {
      toast.success(`Tarjeta completa: ${completa.nombre} → ${completa.recompensa}`, { duration: 6000 });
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
      avisarCaja();
      toast.success(`Anotaste que ${t.cliente?.nombre} te debe ${money(t.servicio?.precio)}`, {
        accion: { label: 'Deshacer', onClick: () => deshacerFiado(t.id) },
      });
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
      toast.info(`El turno de ${t.cliente?.nombre} volvió a Cobrar.`);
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
      avisarCaja();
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
      avisarCaja();
      toast.success(`Cobraste ${money(d.saldo)} de fiado a ${d.cliente?.nombre}`);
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
      avisarCobroHecho({ turnoId: t.id, tipo: 'cobro' });
      toast.success(`Cobraste ${money(saldo)} a ${t.cliente?.nombre}, en ${METODO_LABEL[metodo].toLowerCase()}`, {
        accion: { label: 'Deshacer', onClick: () => deshacerCobro(data.id) },
      });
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
    { id: 'detalle', label: 'Cobrar con descuento o propina', icono: 'edit', onClick: () => abrirCobro({ turno: t }) },
    { id: 'link', label: 'Abrir link de pago', icono: 'link', onClick: () => generarLinkPago(t, 'abrir') },
    {
      id: 'wa',
      label: 'Link por WhatsApp',
      icono: 'whatsapp',
      oculto: !t.cliente?.telefono,
      onClick: () => generarLinkPago(t, 'whatsapp'),
    },
    { id: 'debe', label: 'Queda debiendo', icono: 'fileText', onClick: () => marcarDebe(t) },
  ];

  const filaPorCobrar = (t) => (
    <li key={t.id} className={`${styles.fila} ${styles.filaPorCobrar}`}>
      <div className={styles.filaTexto}>
        <span className={styles.filaNombre}>{t.cliente?.nombre}</span>
        <span className={styles.filaSub}>{t.servicio?.nombre}</span>
        <span className={styles.filaMeta}>
          {diaLegible(t.fecha)} {hora(t.fecha)}
          {t.senia > 0 && `, dejó ${money(t.senia)} de seña`}
        </span>
      </div>
      <div className={styles.filaMonto}>
        <span className={styles.montoValor}>{money(saldoTurno(t))}</span>
        {t.senia > 0 && <span className={styles.filaMontoNota}>de {money(t.servicio?.precio)}</span>}
      </div>
      <div className={styles.filaAcciones}>
        <Button size="sm" onClick={() => cobrarExpress(t)} disabled={cobrandoId === t.id}>
          {cobrandoId === t.id ? 'Cobrando...' : 'Cobrar'}
        </Button>
        <MenuAcciones label={`Acciones del turno de ${t.cliente?.nombre}`} items={accionesTurno(t)} />
      </div>
    </li>
  );

  return (
    <div className={styles.page}>
      {loading ? (
        <FilasEsqueleto />
      ) : tab === 'porCobrar' ? (
        <div>
          <div className={styles.barra}>
            <h2 className={styles.subtitulo}>
              {deHoy.length === 0 ? 'Nada para cobrar hoy' : `Para cobrar: ${deHoy.length} ${deHoy.length === 1 ? 'turno' : 'turnos'}`}
            </h2>
            <div className={styles.headerActions}>
              <Button variant="secondary" onClick={() => abrirCobro()}>Vino sin turno</Button>
              <MenuAcciones
                label="Más opciones de cobros"
                items={[{ id: 'pase', label: 'Vender pase de sesiones', icono: 'gift', onClick: () => setShowPase(true) }]}
              />
            </div>
          </div>
          {pendientes.length > 0 && (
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
          )}
          {deHoy.length > 0 && <ul className={styles.lista}>{deHoy.map(filaPorCobrar)}</ul>}
          {proximos.length > 0 && (
            <>
              <button type="button" className={styles.proximos} aria-expanded={verProximos} onClick={() => setVerProximos(!verProximos)}>
                Próximos días: {proximos.length} {proximos.length === 1 ? 'turno' : 'turnos'}
                <span>{verProximos ? 'Ocultar' : 'Ver'}</span>
              </button>
              {verProximos && <ul className={styles.lista}>{proximos.map(filaPorCobrar)}</ul>}
            </>
          )}
        </div>
      ) : tab === 'deben' ? (
        <div>
          <div className={styles.barra}>
            <h2 className={styles.subtitulo}>{totalDeben > 0 ? `Te deben ${money(totalDeben)}` : 'Fiado'}</h2>
            <Button variant="secondary" onClick={() => setShowNuevaDeuda(true)}>Anotar una deuda</Button>
          </div>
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
                        Desde: {diaLegible(d.creadoEn).toLowerCase()}
                        {abonado > 0 && `, ya pagó ${money(abonado)}`}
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
                        Cobrar
                      </Button>
                      <MenuAcciones
                        label={`Acciones de la deuda de ${d.cliente?.nombre}`}
                        items={[
                          {
                            id: 'cobrarTodo',
                            label: 'Cobrar todo en efectivo',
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
                      Volver a Cobrar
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


      {showAbonar && abonarDeuda && (
        <Modal title="Cobrar fiado" onClose={() => setShowAbonar(false)}>
          <AbonoForm
            deuda={abonarDeuda}
            onSave={abonar}
            onCancel={() => setShowAbonar(false)}
            loading={saving}
          />
        </Modal>
      )}

      {showNuevaDeuda && (
        <Modal title="Anotar una deuda" onClose={() => setShowNuevaDeuda(false)}>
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
