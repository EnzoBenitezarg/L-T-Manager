'use client';

import { formatearMonto } from '@/lib/formato';
import { guardar } from '@/lib/guardar';
import { confirmar } from '@/lib/confirmar';
import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import Cifra from '@/components/ui/Cifra';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import Icono from '@/components/ui/Icono';
import Pill from '@/components/ui/Pill';
import EmptyState from '@/components/ui/EmptyState';
import Skeleton from '@/components/ui/Skeleton';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import MenuAcciones from '@/components/ui/MenuAcciones';
import TabBar from '@/components/ui/TabBar';
import { usePuede } from '@/components/layout/PanelContexto';
import { abrirTurno, useParametro, useTurnoHecho } from '@/lib/accionesRapidas';
import { useCobroHecho } from '@/lib/cobroRapido';
import { linkWhatsapp } from '@/lib/paginaNegocio';
import { cadaCuantosDias, textoCada } from '@/lib/visitas';
import { toast } from '@/lib/toast';
import { camposFicha, ETIQUETAS_SUG, parsearFicha } from '@/lib/ficha';
import { getTier } from '@/lib/puntos';
import { parseConfig } from '@/lib/negocioConfig';
import TarjetaSelloCard from '@/components/negocio/TarjetaSelloCard';
import ReciboAbonoBtn from '@/components/negocio/ReciboAbonoBtn';
import styles from './clientes.module.css';

const METODOS = ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA'];

const RUBRO_LABEL = {
  BARBERIA: 'Barbería',
  ESTETICA: 'Estética',
  GIMNASIO: 'Gimnasio',
  LAVANDERIA: 'Lavandería',
  RESTAURANTE: 'Restaurante',
  COMERCIO: 'Comercio',
  ALMACEN: 'Almacén',
  CARNICERIA: 'Carnicería',
  VERDULERIA: 'Verdulería',
  FERRETERIA: 'Ferretería',
  FARMACIA: 'Farmacia',
};

const ACTIVIDAD_ICONO = { TURNO: 'calendar', DEUDA: 'clock', ABONO: 'cash', PRESUPUESTO: 'fileText' };

const MEM_ESTADO = {
  AL_DIA: { label: 'Al día', cls: 'memAlDia', tone: 'green', icono: 'check' },
  POR_VENCER: { label: 'Por vencer', cls: 'memPorVencer', tone: 'yellow', icono: 'clock' },
  VENCIDO: { label: 'Vencido', cls: 'memVencido', tone: 'red', icono: 'alertCircle' },
};

function ClienteForm({ inicial, topeDefault, onSave, onCancel, loading }) {
  const [form, setForm] = useState(
    inicial || { nombre: '', dni: '', telefono: '', email: '', notas: '', etiquetas: '', topeCredito: '' }
  );

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form);
  };

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <Input label="Nombre completo *" name="nombre" value={form.nombre} onChange={handleChange} required placeholder="Ej: Juan García" />
      <Input label="DNI" name="dni" value={form.dni || ''} onChange={handleChange} placeholder="Ej: 35123456" />
      <Input label="Teléfono (recomendado)" name="telefono" type="tel" value={form.telefono || ''} onChange={handleChange} placeholder="Ej: 11 1234-5678" />
      <Input label="Email (opcional)" name="email" type="email" value={form.email || ''} onChange={handleChange} placeholder="Ej: juan@email.com" />
      <Input label="Etiquetas" name="etiquetas" value={form.etiquetas || ''} onChange={handleChange} placeholder='Ej: Alérgico a tintura, Prefiere tijera (separadas por coma)' />
      <Input label="Notas / preferencias" name="notas" value={form.notas || ''} onChange={handleChange} placeholder="Notas privadas del cliente" />
      <Input
        label="Tope de crédito ($)"
        name="topeCredito"
        type="number"
        min="0"
        step="0.01"
        value={form.topeCredito ?? ''}
        onChange={handleChange}
        placeholder={topeDefault ? `Ej: ${topeDefault}. Vacío usa el tope general` : 'Ej: 5000. Vacío es sin límite'}
      />
      <div className={styles.formActions}>
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={loading}>{loading ? 'Guardando...' : 'Guardar'}</Button>
      </div>
    </form>
  );
}

function PuntosModal({ clienteId, puntosActuales, modo, onClose, onGuardado }) {
  const [valor, setValor] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const n = Math.floor(Number(valor));
    if (!n || n <= 0) return;
    const nuevo = modo === 'sumar' ? puntosActuales + n : Math.max(0, puntosActuales - n);
    setSaving(true);
    try {
      await fetch(`/api/clientes/${clienteId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ puntos: nuevo }),
      });
      await onGuardado();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={modo === 'sumar' ? 'Sumar puntos' : 'Canjear puntos'} size="sm" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <p className={styles.puntosHint}>
          {modo === 'sumar'
            ? '¿Cuántos puntos le vas a sumar?'
            : `Tiene ${puntosActuales} puntos. ¿Cuántos canjeás?`}
        </p>
        <Input
          label="Puntos"
          name="puntos"
          type="number"
          min="1"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          placeholder="Ej: 10"
          required
        />
        <div className={styles.formActions}>
          <Button variant="secondary" type="button" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</Button>
        </div>
      </form>
    </Modal>
  );
}

function PuntosCard({ detail, config, onRecargar }) {
  const [modal, setModal] = useState(null);

  const activa = config?.fidelizacionActiva !== false;
  const puntos = Number(detail.puntos) || 0;
  const tier = getTier(puntos, config);
  const puntosPeso = Number(config?.puntosPorPeso) || 100;
  const valorPunto = Number(config?.valorPunto) || 0.5;
  const movimientos = detail.movimientosPuntos || [];
  const tierCls = { Bronce: styles.tierBronce, Plata: styles.tierPlata, Oro: styles.tierOro }[tier.nombre];

  return (
    <>
      <div className={styles.fichaSection}>
        <div className={styles.fichaSectionTitle}>Fidelización (puntos)</div>

        {!activa ? (
          <div className={styles.fichaEmpty}>La fidelización está desactivada en Ajustes.</div>
        ) : (
          <>
            <div className={styles.puntosCard}>
              <div>
                <span className={`${styles.tierBadge} ${tierCls}`}>{tier.nombre}</span>
                <div className={styles.puntosValor}>{puntos}</div>
                <div className={styles.puntosLabel}>
                  Gana 1 punto por cada ${puntosPeso} · cada punto vale ${valorPunto}
                </div>
                {tier.siguienteTier && (
                  <div className={styles.tierProgreso}>
                    <div className={styles.tierProgresoBar}>
                      <span className={styles.tierProgresoFill} style={{ width: `${tier.progresoPct}%` }} />
                    </div>
                    <div className={styles.tierProgresoTxt}>
                      Faltan {tier.puntosFaltantes} pts para {tier.siguienteTier}
                    </div>
                  </div>
                )}
              </div>
              <div className={styles.puntosAcciones}>
                <Button variant="secondary" size="sm" onClick={() => setModal('sumar')}>Sumar puntos</Button>
                <Button variant="secondary" size="sm" onClick={() => setModal('canjear')}>Canjear</Button>
              </div>
            </div>

            {movimientos.length > 0 && (
              <div className={styles.movPuntos}>
                {movimientos.slice(0, 6).map((m) => (
                  <div key={m.id} className={styles.movPuntosRow}>
                    <span className={`${styles.movPuntosChip} ${m.tipo === 'CANJE' ? styles.movPuntosNeg : styles.movPuntosPos}`}>
                      {m.tipo === 'CANJE' ? '−' : '+'}{m.puntos}
                    </span>
                    <span className={styles.movPuntosDesc}>{m.descripcion || m.tipo}</span>
                    <span className={styles.movPuntosFecha}>{new Date(m.creadoEn).toLocaleDateString('es-AR')}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      {modal && (
        <PuntosModal
          clienteId={detail.id}
          puntosActuales={detail.puntos}
          modo={modal}
          onClose={() => setModal(null)}
          onGuardado={onRecargar}
        />
      )}
    </>
  );
}

function TarjetasSelloSection({ detail, onRecargar }) {
  const [loading, setLoading] = useState(false);
  const progresos = detail.progresosSello || [];

  const accion = async (progreso, tipo) => {
    setLoading(true);
    try {
      const res = await fetch('/api/sellos/progreso', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clienteId: detail.id, tarjetaId: progreso.tarjetaId, accion: tipo }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'No se pudo actualizar');
      if (tipo === 'CANJEAR') {
        toast.success(`Recompensa canjeada: ${progreso.tarjeta.recompensa}`);
      } else if (d.completada) {
        toast.success(`Tarjeta completa. Puede canjear: ${progreso.tarjeta.recompensa}`);
      }
      await onRecargar();
    } catch (e) {
      toast.error(e.message || 'No se pudo actualizar');
    } finally {
      setLoading(false);
    }
  };

  if (progresos.length === 0) return null;

  return (
    <div className={styles.fichaSection}>
      <div className={styles.fichaSectionTitle}>Tarjetas de sellos</div>
      <div className={styles.tarjetasSello}>
        {progresos.map((p) => (
          <TarjetaSelloCard
            key={p.id}
            progreso={p}
            loading={loading}
            onAccion={(t) => accion(p, t)}
          />
        ))}
      </div>
    </div>
  );
}

function FichaCamposSection({ detail, rubro, onRecargar }) {
  const campos = camposFicha(rubro);
  const parsed = parsearFicha(detail.notas);
  const [datos, setDatos] = useState(() => {
    const inicial = {};
    for (const c of campos || []) inicial[c] = parsed.datos?.[c] || '';
    return inicial;
  });
  const [saving, setSaving] = useState(false);

  if (!campos) return null;

  const guardarFicha = async () => {
    setSaving(true);
    try {
      await fetch(`/api/clientes/${detail.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ficha: { datos, nota: parsed.nota } }),
      });
      toast.success('Ficha guardada');
      await onRecargar();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.fichaSection}>
      <div className={styles.fichaSectionTitle}>Ficha {RUBRO_LABEL[rubro] || rubro}</div>
      <div className={styles.fichaCamposGrid}>
        {campos.map((campo) => (
          <Input
            key={campo}
            label={campo}
            name={campo}
            value={datos[campo] || ''}
            onChange={(e) => setDatos({ ...datos, [campo]: e.target.value })}
          />
        ))}
      </div>
      <div className={styles.formActions}>
        <Button size="sm" onClick={guardarFicha} disabled={saving}>
          {saving ? 'Guardando...' : 'Guardar ficha'}
        </Button>
      </div>
    </div>
  );
}

function EtiquetasSection({ detail, onRecargar }) {
  const [etiquetas, setEtiquetas] = useState(
    () => (detail.etiquetas || '').split(',').map((e) => e.trim()).filter(Boolean)
  );
  const [nueva, setNueva] = useState('');
  const [saving, setSaving] = useState(false);

  const agregar = () => {
    const t = nueva.trim();
    if (!t) return;
    if (!etiquetas.some((x) => x.toLowerCase() === t.toLowerCase())) {
      setEtiquetas([...etiquetas, t]);
    }
    setNueva('');
  };

  const quitar = (i) => setEtiquetas(etiquetas.filter((_, j) => j !== i));

  const guardar = async () => {
    setSaving(true);
    try {
      await fetch(`/api/clientes/${detail.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ etiquetas: etiquetas.join(', ') }),
      });
      toast.success('Etiquetas guardadas');
      await onRecargar();
    } finally {
      setSaving(false);
    }
  };

  const sugerencias = ETIQUETAS_SUG.filter(
    (s) => !etiquetas.some((x) => x.toLowerCase() === s.toLowerCase())
  );

  return (
    <div className={styles.fichaSection}>
      <div className={styles.fichaSectionTitle}>Etiquetas</div>
      <div className={styles.tagRow}>
        {etiquetas.length === 0 ? (
          <span className={styles.fichaEmpty}>Sin etiquetas todavía.</span>
        ) : (
          etiquetas.map((e, i) => (
            <span key={i} className={styles.tag}>
              {e}
              <button
                type="button"
                className={styles.etiquetaX}
                onClick={() => quitar(i)}
                aria-label={`Quitar ${e}`}
              >
                ×
              </button>
            </span>
          ))
        )}
      </div>
      <div className={styles.etiquetaInputRow}>
        <Input
          name="nuevaEtiqueta"
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              agregar();
            }
          }}
          placeholder="Nueva etiqueta..."
          className={styles.etiquetaInput}
        />
        <Button variant="secondary" size="sm" onClick={agregar} disabled={!nueva.trim()}>
          Agregar
        </Button>
      </div>
      {sugerencias.length > 0 && (
        <div className={styles.tagRow}>
          {sugerencias.map((s) => (
            <button
              key={s}
              type="button"
              className={styles.etiquetaSug}
              onClick={() => setEtiquetas([...etiquetas, s])}
            >
              + {s}
            </button>
          ))}
        </div>
      )}
      <div className={styles.formActions}>
        <Button size="sm" onClick={guardar} disabled={saving}>
          {saving ? 'Guardando...' : 'Guardar etiquetas'}
        </Button>
      </div>
    </div>
  );
}

function FiadoSection({ detail, config }) {
  const deudas = detail.deudas || [];
  const abiertas = deudas.filter((d) => d.estado === 'ABIERTA');
  const tope = detail.topeCredito !== null && detail.topeCredito !== undefined
    ? detail.topeCredito
    : config?.fiados?.topeDefault ?? null;

  return (
    <div className={styles.fichaSection}>
      <div className={styles.fichaSectionTitle}>Fiado / deudas</div>

      <div className={styles.fiadoResumen}>
        <div className={styles.fiadoChip}>
          <span className={styles.fiadoChipLabel}>Tope de crédito</span>
          <span className={styles.fiadoChipValor}>
            {tope !== null ? `$${Number(tope).toLocaleString('es-AR')}` : 'Sin límite'}
          </span>
        </div>
        <div className={`${styles.fiadoChip} ${Number(detail.totalDeuda || 0) > 0 ? styles.fiadoChipDeuda : ''}`}>
          <span className={styles.fiadoChipLabel}>Deuda actual</span>
          <span className={styles.fiadoChipValor}>
            {Number(detail.totalDeuda || 0) > 0
              ? `$${Number(detail.totalDeuda).toLocaleString('es-AR')}`
              : 'Al día'}
          </span>
        </div>
        {Number(detail.totalMora || 0) > 0 && (
          <Pill tone="red">Recargo por mora: ${Number(detail.totalMora).toLocaleString('es-AR')}</Pill>
        )}
      </div>

      {abiertas.length === 0 ? (
        <div className={styles.fichaEmpty}>Sin deudas. ¡Todo al día!</div>
      ) : (
        <div className={styles.deudasLista}>
          {abiertas.map((d) => {
            const ultimoAbono = d.abonos?.[0];
            return (
              <div key={d.id} className={styles.deudaRow}>
                <div className={styles.deudaInfo}>
                  <div className={styles.deudaNombre}>{d.concepto}</div>
                  <div className={styles.deudaSaldo}>
                    Debe ${Number(d.saldo).toLocaleString('es-AR')}
                    {d.enMora && (
                      <Pill tone="red">En mora +${Number(d.moraImporte).toLocaleString('es-AR')}</Pill>
                    )}
                  </div>
                  {ultimoAbono && (
                    <div className={styles.deudaAbono}>
                      Último abono: ${Number(ultimoAbono.monto).toLocaleString('es-AR')}{' '}
                      ({new Date(ultimoAbono.fecha).toLocaleDateString('es-AR')})
                    </div>
                  )}
                </div>
                {ultimoAbono && <ReciboAbonoBtn deuda={d} abono={ultimoAbono} />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function HistorialSection({ actividad }) {
  if (!actividad || actividad.length === 0) {
    return <div className={styles.fichaEmpty}>Todavía no hay actividad registrada.</div>;
  }
  return (
    <div className={styles.timeline}>
      {actividad.map((ev, i) => (
        <div key={i} className={styles.timelineItem}>
          <div className={styles.timelineIcon} aria-hidden="true">
            <Icono nombre={ACTIVIDAD_ICONO[ev.tipo] || 'info'} size={16} />
          </div>
          <div className={styles.timelineContent}>
            <div className={styles.timelineServicio}>{ev.titulo}</div>
            <div className={styles.timelineMeta}>{ev.detalle}</div>
            <div className={styles.historialFecha}>{new Date(ev.fecha).toLocaleString('es-AR')}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

const VISTAS = [
  { key: 'resumen', label: 'Resumen' },
  { key: 'historial', label: 'Historial' },
  { key: 'datos', label: 'Datos' },
];

const diaYMes = (f) => new Date(f).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' });

function FichaCliente({ cliente, rubro, config, clientes, onClose, onFusionada, onEditar, onEliminar, onCuota }) {
  const router = useRouter();
  const puede = usePuede();
  const [vista, setVista] = useState('resumen');
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [registrando, setRegistrando] = useState(false);
  const [checkInMsg, setCheckInMsg] = useState('');
  const [blockSaving, setBlockSaving] = useState(false);
  const [fusionAbierta, setFusionAbierta] = useState(false);
  const [fusionDestino, setFusionDestino] = useState('');
  const [fusionSaving, setFusionSaving] = useState(false);

  const otrosClientes = (clientes || [])
    .filter((c) => c.id !== cliente.id)
    .sort((a, b) => a.nombre.localeCompare(b.nombre));

  const recargar = useCallback(async () => {
    const r = await fetch(`/api/clientes/${cliente.id}`);
    if (r.ok) setDetail(await r.json());
    setLoading(false);
  }, [cliente.id]);

  useEffect(() => { recargar(); }, [recargar]);
  useCobroHecho(recargar);
  useTurnoHecho(recargar);

  const volver = (
    <button type="button" className={styles.volver} onClick={onClose}>
      <Icono nombre="arrowLeft" size={18} /> {rubro === 'GIMNASIO' ? 'Socios' : 'Clientes'}
    </button>
  );

  const registrarCheckIn = async () => {
    setRegistrando(true);
    setCheckInMsg('');
    try {
      const res = await fetch('/api/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clienteId: cliente.id }),
      });
      const d = await res.json();
      if (!res.ok) {
        setCheckInMsg(d.error || 'No se pudo registrar');
      } else {
        setCheckInMsg('Ingreso registrado');
        await recargar();
      }
    } catch {
      setCheckInMsg('Error de conexión');
    } finally {
      setRegistrando(false);
    }
  };

  const toggleBloqueo = async () => {
    setBlockSaving(true);
    try {
      const res = await fetch(`/api/clientes/${detail.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bloqueado: !detail.bloqueado }),
      });
      if (!res.ok) throw new Error('bloqueo');
      toast.success(detail.bloqueado ? 'Cliente desbloqueado' : 'Cliente bloqueado');
      await recargar();
    } catch {
      toast.error('No se pudo actualizar el bloqueo');
    } finally {
      setBlockSaving(false);
    }
  };

  const toggleMayorista = async () => {
    setBlockSaving(true);
    try {
      const res = await fetch(`/api/clientes/${detail.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ esMayorista: !detail.esMayorista }),
      });
      if (!res.ok) throw new Error('mayorista');
      toast.success(detail.esMayorista ? 'Dejó de ser mayorista' : 'Ahora es mayorista');
      await recargar();
    } catch {
      toast.error('No se pudo actualizar el perfil de mayorista');
    } finally {
      setBlockSaving(false);
    }
  };

  const fusionar = async (e) => {
    e.preventDefault();
    if (!fusionDestino) return;
    setFusionSaving(true);
    try {
      const res = await fetch('/api/clientes/fusionar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ origenId: detail.id, destinoId: Number(fusionDestino) }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || 'No se pudieron unir los clientes');
        return;
      }
      toast.success('Clientes unidos. El duplicado se eliminó y todo su historial quedó en el cliente elegido.');
      setFusionAbierta(false);
      onFusionada?.();
    } catch {
      toast.error('Error de conexión');
    } finally {
      setFusionSaving(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.ficha}>
        {volver}
        <div className={styles.fichaLoading} aria-hidden="true">
          <Skeleton width="12rem" height="2rem" />
          <Skeleton height="3rem" radius="var(--r-md)" />
          <Skeleton height="9rem" radius="var(--r-md)" />
        </div>
      </div>
    );
  }
  if (!detail) {
    return (
      <div className={styles.ficha}>
        {volver}
        <EmptyState icono="user" titulo="No encontramos a este cliente" detalle="Puede que lo hayan borrado o unido con otro.">
          <Button onClick={onClose}>Ver todos</Button>
        </EmptyState>
      </div>
    );
  }

  const fichaParseada = parsearFicha(detail.notas);

  const etiquetas = (detail.etiquetas || '')
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);

  const waLink = detail.telefono
    ? `https://wa.me/${detail.telefono.replace(/[^\d]/g, '')}`
    : null;
  const mem = detail.membresia;
  const noShows = Number(detail.noShows || 0);

  const ahora = new Date();
  const visitas = (detail.turnos || []).filter((t) => t.estado === 'COMPLETADO' || t.pago);
  const proximo = (detail.turnos || []).filter((t) => t.estado === 'PENDIENTE' && new Date(t.fecha) > ahora).at(-1);
  const costumbre = textoCada(cadaCuantosDias(visitas.map((t) => t.fecha)));
  const puntos = Number(detail.puntos) || 0;
  const datos = [
    ['Última visita', visitas[0] ? `${diaYMes(visitas[0].fecha)}${visitas[0].servicio ? `, ${visitas[0].servicio.nombre}` : ''}` : 'Todavía no vino'],
    proximo && ['Próximo turno', `${diaYMes(proximo.fecha)} a las ${new Date(proximo.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })}`],
    costumbre && ['Suele venir', costumbre],
    Number(detail.totalGastado) > 0 && ['Gastó en total', formatearMonto(detail.totalGastado)],
    noShows > 0 && ['Faltó sin avisar', noShows === 1 ? '1 vez' : `${noShows} veces`],
    config?.fidelizacionActiva !== false && puntos > 0 && ['Puntos', String(puntos)],
    fichaParseada.nota && ['Nota', fichaParseada.nota],
  ].filter(Boolean);
  const otrosMovimientos = (detail.actividad || []).filter((a) => a.tipo !== 'TURNO');

  return (
    <>
      <div className={styles.ficha}>
      {volver}
      <div className={styles.fichaHeader}>
        <div className={styles.fichaQuien}>
          <h1 className={styles.fichaName}>{detail.nombre}</h1>
          <p className={styles.fichaContact}>
            {detail.telefono && <a href={`tel:${detail.telefono}`}>{detail.telefono}</a>}
            {etiquetas.length > 0 && <span>{etiquetas.join(', ')}</span>}
          </p>
        </div>
        <MenuAcciones
          label={`Más opciones de ${detail.nombre}`}
          items={[
            { id: 'editar', label: 'Editar datos', icono: 'edit', onClick: () => onEditar(detail) },
            { id: 'cuota', label: 'Cobrar cuota', icono: 'cash', oculto: rubro !== 'GIMNASIO', onClick: () => onCuota(detail) },
            { id: 'unir', label: 'Unir con un repetido', icono: 'users', disabled: otrosClientes.length === 0, onClick: () => { setFusionDestino(''); setFusionAbierta(true); } },
            { id: 'bloquear', label: detail.bloqueado ? 'Desbloquear' : 'Bloquear', icono: 'lock', disabled: blockSaving, onClick: toggleBloqueo },
            { id: 'eliminar', label: 'Eliminar', icono: 'trash', tono: 'danger', onClick: () => onEliminar(detail) },
          ]}
        />
      </div>

      {detail.bloqueado && <p className={styles.fichaAviso}>Está bloqueado: no puede reservar por la página.</p>}

      {Number(detail.totalDeuda) > 0 && (
        <div className={styles.fichaDeuda}>
          <strong>Debe {formatearMonto(detail.totalDeuda)}</strong>
          {puede('cobrar') && <Button size="sm" onClick={() => router.push(`/cobros?ver=fiado&abonar=${detail.id}`)}>Cobrar fiado</Button>}
        </div>
      )}

      <div className={styles.fichaBotones}>
        {puede('turno') && <Button variant="secondary" onClick={() => abrirTurno({ cliente: { id: detail.id, nombre: detail.nombre } })}>Dar turno</Button>}
        {waLink && <a href={waLink} target="_blank" rel="noopener noreferrer" className={styles.waBtn}><Icono nombre="whatsapp" size={16} /> WhatsApp</a>}
        {puede('vender') && <Button variant="secondary" onClick={() => router.push(`/ventas?cliente=${detail.id}`)}>Vender</Button>}
      </div>

      <TabBar tabs={VISTAS} activeKey={vista} onChange={setVista} />

      {vista === 'resumen' && (<>
      <dl className={styles.fichaDatos}>
        {datos.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>

      {mem && (
        <div className={`${styles.memCard} ${styles[MEM_ESTADO[mem.estado]?.cls]}`}>
          <div className={styles.memIcon}><Icono nombre={MEM_ESTADO[mem.estado]?.icono} size={18} /></div>
          <div className={styles.memInfo}>
            <div className={styles.memTitulo}>{MEM_ESTADO[mem.estado]?.label}</div>
            <div className={styles.memDetalle}>
              {mem.servicio} · paga ${Number(mem.monto).toLocaleString('es-AR')}
              {mem.diasParaVencer >= 0
                ? ` · vence en ${mem.diasParaVencer} día${mem.diasParaVencer !== 1 ? 's' : ''}`
                : ` · venció hace ${Math.abs(mem.diasParaVencer)} día${Math.abs(mem.diasParaVencer) !== 1 ? 's' : ''}`}
            </div>
          </div>
        </div>
      )}

      {mem && (
        <div className={styles.checkInBar}>
          <Button type="button" size="sm" variant="secondary" disabled={registrando} onClick={registrarCheckIn}>
            {registrando ? 'Registrando...' : 'Registrar ingreso'}
          </Button>
          {detail.checkIns?.[0] && (
            <span className={styles.checkInUltimo}>
              Último: {new Date(detail.checkIns[0].fecha).toLocaleDateString('es-AR')}
            </span>
          )}
          {checkInMsg && <span className={styles.checkInMsg}>{checkInMsg}</span>}
        </div>
      )}

      {detail.deudas?.some((d) => d.estado === 'ABIERTA') && <FiadoSection detail={detail} config={config} />}
      <TarjetasSelloSection detail={detail} onRecargar={recargar} />
      <PasesSection detail={detail} />
      </>)}

      {vista === 'datos' && (<>
      <dl className={styles.fichaDatos}>
        <div><dt>Teléfono</dt><dd>{detail.telefono || 'Sin cargar'}</dd></div>
        <div><dt>DNI</dt><dd>{detail.dni || 'Sin cargar'}</dd></div>
        <div><dt>Email</dt><dd>{detail.email || 'Sin cargar'}</dd></div>
      </dl>
      <PuntosCard detail={detail} config={config} onRecargar={recargar} />
      <FichaCamposSection detail={detail} rubro={rubro} onRecargar={recargar} />
      <EtiquetasSection detail={detail} onRecargar={recargar} />

      <div className={styles.fichaSection}>
        <div className={styles.fichaSectionTitle}>Encuestas</div>
        {detail.cantidadEncuestas > 0 ? (
          <div className={styles.encuestaResumen}>
            <span className={styles.encuestaPromedio}>Promedio: {detail.promedioEncuesta}/5</span>
            <span className={styles.encuestaCantidad}>
              {detail.cantidadEncuestas} {detail.cantidadEncuestas === 1 ? 'encuesta' : 'encuestas'}
            </span>
          </div>
        ) : (
          <div className={styles.fichaEmpty}>Todavía no recibió encuestas.</div>
        )}
        {detail.encuestaLink ? (
          <a href={detail.encuestaLink} target="_blank" rel="noopener noreferrer" className={styles.waBtn}>
            <Icono nombre="whatsapp" size={15} /> Enviar encuesta
          </a>
        ) : (
          <div className={styles.fichaEmpty}>
            Necesita un teléfono y un turno completado para enviarle la encuesta por WhatsApp.
          </div>
        )}
      </div>

      <div className={styles.fichaSection}>
        <div className={styles.fichaSectionTitle}>Precio mayorista</div>
        <div className={styles.opcionesRow}>
          <div>
            <div className={styles.opcionesTitulo}>Cliente mayorista</div>
            <div className={styles.opcionesDesc}>Al venderle en el punto de venta se usan los precios mayoristas.</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={!!detail.esMayorista}
            className={`${styles.switch} ${detail.esMayorista ? styles.switchOn : ''}`}
            onClick={toggleMayorista}
            disabled={blockSaving}
            aria-label="Alternar cliente mayorista"
          >
            <span className={styles.switchKnob} />
          </button>
        </div>
      </div>

      </>)}

      {vista === 'historial' && (<>
      <div className={styles.fichaSection}>
        <div className={styles.fichaSectionTitle}>Turnos</div>
        {detail.turnos?.length === 0 ? (
          <div className={styles.fichaEmpty}>Todavía no tiene turnos.</div>
        ) : (
          <div className={styles.timeline}>
            {detail.turnos.map((t) => (
              <div key={t.id} className={styles.timelineItem}>
                <div className={styles.timelineDate}>
                  {new Date(t.fecha).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' })}
                  <div className={styles.timelineTime}>
                    {new Date(t.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })}
                  </div>
                </div>
                <div className={styles.timelineContent}>
                  <div className={styles.timelineServicio}>{t.servicio?.nombre}</div>
                  <div className={styles.timelineMeta}>
                    {t.estado === 'COMPLETADO' && t.pago
                      ? `Pago: $${Number(t.pago.monto).toLocaleString('es-AR')} (${t.pago.metodo})`
                      : t.estado === 'CANCELADO' ? 'Cancelado' : 'No cobrado'}
                  </div>
                  {t.reservasRespuestas?.length > 0 && (
                    <div className={styles.timelineRespuestas}>
                      {t.reservasRespuestas.map((r) => (
                        <div key={r.id} className={styles.timelineRespuesta}>
                          <span className={styles.timelineRespuestaP}>{r.pregunta?.texto}</span>
                          <span className={styles.timelineRespuestaV}>{r.valor}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {waLink && (
                  <a
                    href={`https://wa.me/${detail.telefono.replace(/[^\d]/g, '')}?text=${encodeURIComponent('Hola ' + detail.nombre + ', te recuerdo tu turno de ' + (t.servicio?.nombre || 'tu turno') + ' el ' + new Date(t.fecha).toLocaleDateString('es-AR') + ' a las ' + new Date(t.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }) + 'hs.')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.timelineWa}
                  >
                    <Icono nombre="whatsapp" size={15} />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {otrosMovimientos.length > 0 && (
        <div className={styles.fichaSection}>
          <div className={styles.fichaSectionTitle}>Fiado y presupuestos</div>
          <HistorialSection actividad={otrosMovimientos} />
        </div>
      )}
      </>)}
      </div>

      {fusionAbierta && (
        <Modal title="Unir con un repetido" size="sm" onClose={() => setFusionAbierta(false)}>
          <form onSubmit={fusionar} className={styles.form}>
            <p className={styles.puntosHint}>
              Elegí con cuál te quedás: todo el historial pasa ahí y <b>{detail.nombre}</b> se elimina.
            </p>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="fusionDestino">Me quedo con *</label>
              <select
                id="fusionDestino"
                className={styles.select}
                value={fusionDestino}
                onChange={(e) => setFusionDestino(e.target.value)}
                required
              >
                <option value="">Seleccionar cliente...</option>
                {otrosClientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                    {c.telefono ? ` (${c.telefono})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.formActions}>
              <Button variant="secondary" type="button" onClick={() => setFusionAbierta(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={fusionSaving || !fusionDestino} variant="danger">
                {fusionSaving ? 'Uniendo...' : 'Unir clientes'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

function PasesSection({ detail }) {
  const [pases, setPases] = useState(null);

  const cargar = useCallback(async () => {
    const r = await fetch(`/api/pases?clienteId=${detail.id}`);
    const d = await r.json().catch(() => []);
    setPases(Array.isArray(d) ? d : []);
  }, [detail.id]);

  useEffect(() => { cargar(); }, [cargar]);

  const cancelarPase = async (p) => {
    if (!(await confirmar(`¿Cancelar "${p.nombre}"?`, { boton: 'Cancelar pase', cancelar: 'Volver', detalle: `Se pierden las ${p.saldo} sesiones que quedan.` }))) return;
    const res = await fetch(`/api/pases/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accion: 'cancelar' }),
    });
    if (!res.ok) {
      toast.error('No se pudo cancelar el pase');
      return;
    }
    toast.success('Pase cancelado');
    cargar();
  };

  const estado = (p) => {
    if (!p.activo) return { cls: styles.paseEstadoInactivo, label: 'Cancelado' };
    if (p.saldo <= 0) return { cls: styles.paseEstadoInactivo, label: 'Agotado' };
    if (p.vigenciaDias && !p.vigente) return { cls: styles.paseEstadoInactivo, label: 'Vencido' };
    return { cls: styles.paseEstadoActivo, label: 'Vigente' };
  };

  if (!pases?.length) return null;

  return (
    <div className={styles.fichaSection}>
      <div className={styles.fichaSectionTitle}>Pases de sesiones</div>
        <div className={styles.pasesList}>
          {pases.map((p) => {
            const est = estado(p);
            return (
              <div key={p.id} className={styles.paseRow}>
                <div className={styles.paseInfo}>
                  <div className={styles.paseNombre}>
                    {p.nombre}
                    <span className={est.cls}>{est.label}</span>
                  </div>
                  <div className={styles.paseMeta}>
                    {p.servicio?.nombre ? `${p.servicio.nombre} · ` : 'Cualquier servicio · '}
                    {p.saldo} de {p.cantidadTotal} sesiones
                    {p.vigenciaDias ? ` · vence ${new Date(p.vencimiento).toLocaleDateString('es-AR')}` : ''}
                  </div>
                </div>
                {p.vigente && (
                  <Button variant="ghostRed" size="iconSm" onClick={() => cancelarPase(p)}>
                    Cancelar
                  </Button>
                )}
              </div>
            );
          })}
        </div>
    </div>
  );
}

function haceCuanto(fecha) {
  const dias = Math.floor((Date.now() - new Date(fecha).getTime()) / 864e5);
  if (dias < 1) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias < 30) return `hace ${dias} días`;
  const meses = Math.floor(dias / 30);
  if (meses < 12) return `hace ${meses} ${meses === 1 ? 'mes' : 'meses'}`;
  return 'hace más de un año';
}

export default function ClientesPage() {
  const [clientes, setClientes] = useState([]);
  const [rubro, setRubro] = useState('BARBERIA');
  const [configPuntos, setConfigPuntos] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingCliente, setEditingCliente] = useState(null);
  // La ficha vive en la dirección (?ficha=ID): "atrás" vuelve a la lista.
  const fichaId = Number(useSearchParams().get('ficha')) || null;
  const [vueltaFicha, setVueltaFicha] = useState(0);
  const abrirFicha = (id) => window.history.pushState(null, '', id ? `/clientes?ficha=${id}` : '/clientes');
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importResult, setImportResult] = useState(null);
  const [importRevision, setImportRevision] = useState(null);
  const [importError, setImportError] = useState('');
  const [importing, setImporting] = useState(false);

  // Segmentos guardados
  const [segmentos, setSegmentos] = useState([]);
  const [showGuardarSegmento, setShowGuardarSegmento] = useState(false);
  const [segmentoNombre, setSegmentoNombre] = useState('');
  const [guardandoSeg, setGuardandoSeg] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Alta rápida
  const [quickOn, setQuickOn] = useState(false);
  const [quickNombre, setQuickNombre] = useState('');
  const [quickDni, setQuickDni] = useState('');
  const [quickTel, setQuickTel] = useState('');
  const [quickSaving, setQuickSaving] = useState(false);
  const [quickMsg, setQuickMsg] = useState('');
  const [quickMsgError, setQuickMsgError] = useState(false);
  const [clienteABorrar, setClienteABorrar] = useState(null);
  const [borrando, setBorrando] = useState(false);

  // Cobro de cuota (gimnasio)
  const [cuotaCliente, setCuotaCliente] = useState(null);
  const [servicios, setServicios] = useState([]);
  const [cuotaForm, setCuotaForm] = useState({ servicioId: '', metodo: 'EFECTIVO', monto: '' });
  const [cuotaSaving, setCuotaSaving] = useState(false);

  const esGim = rubro === 'GIMNASIO';
  const puede = usePuede();

  const fetchClientes = useCallback(async (q = '') => {
    const url = q ? `/api/clientes?q=${encodeURIComponent(q)}` : '/api/clientes';
    const [cRes, nRes] = await Promise.all([
      fetch(url),
      fetch('/api/negocios/activo'),
    ]);
    const data = await cRes.json();
    if (Array.isArray(data)) setClientes(data);
    try {
      const nD = await nRes.json();
      if (nD.negocio?.rubro) setRubro(nD.negocio.rubro);
      setConfigPuntos(parseConfig(nD.negocio?.config));
    } catch {}
    setLoading(false);
  }, []);

  // Búsqueda server-side con debounce (T26). Sin texto, vuelve a traer todo.
  const primeraBusqueda = useRef(true);
  useEffect(() => {
    if (primeraBusqueda.current) {
      primeraBusqueda.current = false;
      return undefined;
    }
    const q = search.trim();
    const t = setTimeout(() => { fetchClientes(q); }, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [search, fetchClientes]);

  const cargarSegmentos = useCallback(async () => {
    try {
      const res = await fetch('/api/clientes/segmentos');
      if (res.ok) setSegmentos(await res.json());
    } catch {}
  }, []);

  useEffect(() => { fetchClientes(); cargarSegmentos(); }, [fetchClientes, cargarSegmentos]);

  const filtered = clientes.filter(
    (c) =>
      c.nombre.toLowerCase().includes(search.toLowerCase()) ||
      (c.telefono && c.telefono.includes(search)) ||
      (c.etiquetas && c.etiquetas.toLowerCase().includes(search.toLowerCase()))
  );

  const guardarSegmento = async (e) => {
    e.preventDefault();
    const nombre = segmentoNombre.trim();
    if (!nombre || guardandoSeg) return;
    setGuardandoSeg(true);
    try {
      const res = await fetch('/api/clientes/segmentos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, busqueda: search }),
      });
      if (res.ok) {
        toast.success('Segmento guardado');
        setShowGuardarSegmento(false);
        setSegmentoNombre('');
        cargarSegmentos();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || 'No se pudo guardar el segmento');
      }
    } finally {
      setGuardandoSeg(false);
    }
  };

  const borrarSegmento = async (id) => {
    const res = await fetch(`/api/clientes/segmentos/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setSegmentos((prev) => prev.filter((s) => s.id !== id));
      toast.success('Segmento eliminado');
    } else {
      toast.error('No se pudo eliminar el segmento');
    }
  };

  const aplicarSegmento = (busqueda) => setSearch(busqueda);

  const exportarCSV = () => {
    if (!filtered.length || exporting) return;
    setExporting(true);
    try {
      const escCSV = (x) => {
        let s = x == null ? '' : String(x);
        if (/^[\s]*[=+@-]/.test(s)) s = "'" + s;
        return '"' + s.replace(/"/g, '""') + '"';
      };
      const header = ['Nombre', 'DNI', 'Teléfono', 'Email', 'Etiquetas', 'Turnos', ...(esGim ? ['Membresía'] : [])];
      const filas = filtered.map((c) => {
        const mem = esGim && c.membresia
          ? `${MEM_ESTADO[c.membresia.estado]?.label || c.membresia.estado}${c.membresia.servicio ? ` · ${c.membresia.servicio}` : ''}`
          : '';
        return [
          c.nombre, c.dni, c.telefono, c.email, c.etiquetas || '',
          c._count?.turnos || 0, ...(esGim ? [mem] : []),
        ].map(escCSV).join(',');
      });
      const csv = '\uFEFF' + [header.map(escCSV).join(','), ...filas].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `clientes_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const openNew = () => { setEditingCliente(null); setShowModal(true); };
  useParametro('nuevo', openNew);
  const openEdit = (c) => { setEditingCliente(c); setShowModal(true); };
  const closeModal = () => { setShowModal(false); setEditingCliente(null); };

  const handleSave = async (form) => {
    setSaving(true);
    const url = editingCliente ? `/api/clientes/${editingCliente.id}` : '/api/clientes';
    const method = editingCliente ? 'PUT' : 'POST';
    const ok = await guardar(url, method, form);
    setSaving(false);
    if (!ok) return;
    closeModal();
    setVueltaFicha((v) => v + 1);
    await fetchClientes();
  };

  const handleDelete = async () => {
    if (!clienteABorrar) return;
    setBorrando(true);
    try {
      const res = await fetch(`/api/clientes/${clienteABorrar.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('delete');
      toast.success(`${clienteABorrar.nombre} eliminado`);
      setClienteABorrar(null);
      if (fichaId === clienteABorrar.id) abrirFicha(null);
      await fetchClientes();
    } catch {
      toast.error('No se pudo eliminar el cliente');
    } finally {
      setBorrando(false);
    }
  };

  // Alta rápida: solo nombre + DNI + teléfono opcional
  const handleQuickAdd = async (e) => {
    e.preventDefault();
    if (!quickNombre.trim()) return;
    setQuickSaving(true);
    setQuickMsgError(false);
    try {
      const res = await fetch('/api/clientes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: quickNombre.trim(), dni: quickDni.trim() || null, telefono: quickTel.trim() || null }),
      });
      if (!res.ok) {
        setQuickMsgError(true);
        setQuickMsg('No se pudo agregar. Verificá que el nombre no esté repetido.');
        setTimeout(() => setQuickMsg(''), 4000);
      } else {
        setQuickMsg(`${quickNombre.trim()} agregado`);
        setQuickNombre('');
        setQuickDni('');
        setQuickTel('');
        setTimeout(() => setQuickMsg(''), 2500);
      }
      await fetchClientes();
    } catch {
      setQuickMsgError(true);
      setQuickMsg('Error de conexión');
    } finally {
      setQuickSaving(false);
    }
  };

  // Importar en dos pasos: primero se revisa (no guarda nada), después se guarda
  // exactamente lo que se vio. Una tabla de Excel se lee sin IA.
  const cerrarImport = () => {
    setShowImport(false);
    setImportText('');
    setImportRevision(null);
    setImportResult(null);
    setImportError('');
  };

  const enviarImport = async (cuerpo) => {
    setImporting(true);
    setImportError('');
    try {
      const res = await fetch('/api/clientes/importar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpo),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo importar');
      return data;
    } catch (e) {
      setImportError(e.message || 'Error de conexión');
      return null;
    } finally {
      setImporting(false);
    }
  };

  const revisarImport = async () => {
    if (!importText.trim()) return;
    const data = await enviarImport({ texto: importText, revisar: true, usarIA: true });
    if (data) setImportRevision(data);
  };

  const guardarImport = async () => {
    if (!importRevision?.nuevos?.length) return;
    const data = await enviarImport({ clientes: importRevision.nuevos });
    if (!data) return;
    setImportResult(data);
    setImportRevision(null);
    await fetchClientes();
  };

  // Abrir cobro de cuota
  const abrirCuota = async (cliente) => {
    setCuotaCliente(cliente);
    setCuotaForm({ servicioId: '', metodo: 'EFECTIVO', monto: '' });
    const res = await fetch('/api/servicios');
    setServicios(await res.json());
  };

  const registrarCuota = async (e) => {
    e.preventDefault();
    if (!cuotaForm.servicioId) return;
    setCuotaSaving(true);
    try {
      const res = await fetch('/api/cobros/cuota', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clienteId: cuotaCliente.id, servicioId: cuotaForm.servicioId, metodo: cuotaForm.metodo, monto: cuotaForm.monto }),
      });
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error || 'No se pudo registrar la cuota');
      } else {
        toast.success(`Cuota registrada para ${cuotaCliente.nombre}`);
        setCuotaCliente(null);
        await fetchClientes();
        setVueltaFicha((v) => v + 1);
      }
    } catch {
      toast.error('Error de conexión');
    } finally {
      setCuotaSaving(false);
    }
  };

  return (
    <div className={styles.page}>
      {fichaId ? (
        <FichaCliente
          key={`${fichaId}-${vueltaFicha}`}
          cliente={{ id: fichaId }}
          rubro={rubro}
          config={configPuntos}
          clientes={clientes}
          onClose={() => abrirFicha(null)}
          onFusionada={() => { abrirFicha(null); fetchClientes(); }}
          onEditar={(d) => openEdit(clientes.find((c) => c.id === d.id) || d)}
          onEliminar={setClienteABorrar}
          onCuota={abrirCuota}
        />
      ) : (<>
      <PageHeader
        title={esGim ? 'Socios' : 'Clientes'}
        subtitle={<Cifra cargando={loading} ancho="18ch">{`${clientes.length} ${esGim ? 'socio' : 'cliente'}${clientes.length !== 1 ? 's' : ''} registrado${clientes.length !== 1 ? 's' : ''}`}</Cifra>}
        action={
          <div className={styles.headerActions}>
            {esGim && (
              <Link href="/clientes/membresias" className={styles.headerLink}>
                <Icono nombre="dumbbell" size={16} /> Membresías
              </Link>
            )}
            <Button onClick={openNew}><Icono nombre="plus" size={16} /> Nuevo cliente</Button>
          </div>
        }
      />

      {/* Buscar */}
      <div className={styles.toolbar}>
        <div className={styles.buscador}>
          <Icono nombre="search" size={16} className={styles.buscadorIcono} />
          <input
            type="search"
            className={styles.buscadorInput}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, teléfono o etiqueta"
            aria-label="Buscar clientes"
          />
          {search && (
            <button
              type="button"
              className={styles.buscadorLimpiar}
              onClick={() => setSearch('')}
              aria-label="Limpiar búsqueda"
            >
              <Icono nombre="x" size={14} />
            </button>
          )}
        </div>
        <MenuAcciones
          label="Más opciones de clientes"
          items={[
            { id: 'rapida', label: quickOn ? 'Cerrar carga rápida' : 'Cargar varios seguidos', icono: 'zap', onClick: () => setQuickOn(!quickOn) },
            { id: 'importar', label: 'Importar una lista', icono: 'upload', onClick: () => setShowImport(true) },
            { id: 'exportar', label: exporting ? 'Exportando…' : 'Descargar en Excel', icono: 'download', onClick: exportarCSV, disabled: !filtered.length || exporting },
            { id: 'vista', label: 'Guardar esta búsqueda', icono: 'save', onClick: () => { setSegmentoNombre(''); setShowGuardarSegmento(true); }, oculto: !search },
          ]}
        />
      </div>

      {segmentos.length > 0 && (
        <div className={styles.segmentosRow} role="group" aria-label="Búsquedas guardadas">
          <span className={styles.segmentosLabel}>Búsquedas guardadas:</span>
          {segmentos.map((s) => (
            <span key={s.id} className={styles.segmentoChip}>
              <button
                type="button"
                className={styles.segmentoChipBtn}
                onClick={() => aplicarSegmento(s.busqueda)}
                title={s.busqueda ? `Aplicar búsqueda “${s.busqueda}”` : 'Ver todos los clientes'}
              >
                {s.nombre}
                {s.busqueda ? `: ${s.busqueda}` : ''}
              </button>
              <button
                type="button"
                className={styles.segmentoChipDel}
                onClick={() => borrarSegmento(s.id)}
                aria-label={`Eliminar segmento ${s.nombre}`}
              >
                <Icono nombre="x" size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      {quickOn && (
        <div className={styles.quickPanel}>
          <form onSubmit={handleQuickAdd} className={styles.quickBar}>
            <Input
              name="quickNombre"
              value={quickNombre}
              onChange={(e) => setQuickNombre(e.target.value)}
              placeholder="Nombre (ej: Pedro)"
              aria-label="Nombre del cliente"
              className={styles.quickNombre}
              required
            />
            <Input
              name="quickDni"
              value={quickDni}
              onChange={(e) => setQuickDni(e.target.value)}
              placeholder="DNI"
              aria-label="DNI"
              className={styles.quickDni}
            />
            <Input
              name="quickTel"
              value={quickTel}
              onChange={(e) => setQuickTel(e.target.value)}
              placeholder="Teléfono"
              aria-label="Teléfono"
              className={styles.quickTel}
            />
            <Button type="submit" disabled={quickSaving || !quickNombre.trim()}>
              {quickSaving ? 'Agregando...' : 'Agregar'}
            </Button>
          </form>
          {quickMsg && (
            <p className={quickMsgError ? styles.quickMsgError : styles.quickMsg} role="status">
              {quickMsg}
            </p>
          )}
        </div>
      )}

      {loading ? (
        <div className={styles.lista} aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className={styles.filaEsqueleto}>
              <Skeleton width="40px" height="40px" radius="var(--r-full)" />
              <span className={styles.esqueletoTexto}>
                <Skeleton width="30%" height="0.8rem" />
                <Skeleton width="55%" height="0.7rem" />
              </span>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        search ? (
          <EmptyState
            icono="search"
            titulo="Sin resultados"
            detalle={`No encontramos clientes que coincidan con “${search}”. Probá con el nombre, el teléfono o una etiqueta.`}
          >
            <Button variant="secondary" onClick={() => setSearch('')}>Limpiar búsqueda</Button>
          </EmptyState>
        ) : (
          <EmptyState
            icono="users"
            titulo="Todavía no hay clientes"
            detalle="Cargá el primero con el nombre y listo: después le agendás turnos y ves su historial acá."
          >
            <Button onClick={openNew}><Icono nombre="plus" size={16} /> Nuevo cliente</Button>
            <Button variant="secondary" onClick={() => setShowImport(true)}>
              <Icono nombre="upload" size={16} /> Importar desde WhatsApp
            </Button>
          </EmptyState>
        )
      ) : (
        <>
          {search && (
            <p className={styles.listaResumen} role="status">
              {filtered.length} de {clientes.length} {clientes.length === 1 ? 'cliente' : 'clientes'}
            </p>
          )}
          <ul className={styles.lista}>
            {filtered.map((c) => {
            const etiquetas = (c.etiquetas || '').split(',').map((e) => e.trim()).filter(Boolean);
            const mem = c.membresia;
            const contacto = [
              c.dni ? `DNI ${c.dni}` : null,
              c.telefono || null,
              c.email || null,
            ].filter(Boolean);
            const acciones = [
              ...(puede('turno') ? [{ id: 'turno', label: 'Dar turno', icono: 'calendar', onClick: () => abrirTurno({ cliente: c }) }] : []),
              ...(c.telefono ? [{ id: 'wa', label: 'WhatsApp', icono: 'whatsapp', onClick: () => window.open(linkWhatsapp(c.telefono, ''), '_blank', 'noopener,noreferrer') }] : []),
              { id: 'editar', label: 'Editar', icono: 'edit', onClick: () => openEdit(c) },
              ...(esGim
                ? [{ id: 'cuota', label: 'Cobrar cuota', icono: 'cash', onClick: () => abrirCuota(c) }]
                : []),
              {
                id: 'eliminar',
                label: 'Eliminar',
                icono: 'trash',
                tono: 'danger',
                onClick: () => setClienteABorrar(c),
              },
            ];

            return (
              <li key={c.id} className={styles.fila}>
                <button
                  type="button"
                  className={styles.filaMain}
                  onClick={() => abrirFicha(c.id)}
                >
                  <span className={styles.avatar} aria-hidden="true">
                    {c.nombre.charAt(0).toUpperCase()}
                  </span>
                  <span className={styles.filaTexto}>
                    <span className={styles.filaLinea}>
                      <span className={styles.filaNombre}>{c.nombre}</span>
                      <span className={styles.filaTags}>
                        {esGim && mem ? (
                          <Pill tone={MEM_ESTADO[mem.estado]?.tone}>
                            {MEM_ESTADO[mem.estado]?.label}
                            {mem.servicio ? ` · ${mem.servicio}` : ''}
                          </Pill>
                        ) : (
                          <>
                            {etiquetas.slice(0, 2).map((e, i) => (
                              <span key={i} className={styles.tag}>{e}</span>
                            ))}
                            {etiquetas.length > 2 && (
                              <span className={styles.tagMas}>+{etiquetas.length - 2}</span>
                            )}
                          </>
                        )}
                        {esGim && mem && (
                          <span className={styles.memVence}>
                            {mem.diasParaVencer >= 0
                              ? `vence en ${mem.diasParaVencer} día${mem.diasParaVencer !== 1 ? 's' : ''}`
                              : `venció hace ${Math.abs(mem.diasParaVencer)} día${Math.abs(mem.diasParaVencer) !== 1 ? 's' : ''}`}
                          </span>
                        )}
                      </span>
                    </span>
                    {contacto.length > 0 && (
                      <span className={styles.filaSub}>{contacto.join(' · ')}</span>
                    )}
                  </span>
                  <span className={styles.filaDato}>
                    {c.deuda > 0 ? (
                      <strong className={styles.debe}>Debe {formatearMonto(c.deuda)}</strong>
                    ) : c.ultimaVisita ? (
                      <>Vino {haceCuanto(c.ultimaVisita)}</>
                    ) : null}
                  </span>
                </button>
                <MenuAcciones items={acciones} label={`Acciones de ${c.nombre}`} />
              </li>
            );
          })}
          </ul>
        </>
      )}
      </>)}

      {showModal && (
        <Modal title={editingCliente ? 'Editar cliente' : 'Nuevo cliente'} onClose={closeModal}>
          <ClienteForm
            inicial={editingCliente}
            topeDefault={configPuntos?.fiados?.topeDefault}
            onSave={handleSave}
            onCancel={closeModal}
            loading={saving}
          />
        </Modal>
      )}

      {showGuardarSegmento && (
        <Modal
          title="Guardar esta búsqueda"
          size="sm"
          onClose={() => { setShowGuardarSegmento(false); setSegmentoNombre(''); }}
        >
          <form onSubmit={guardarSegmento}>
            <p className={styles.segmentoHint}>
              Se guarda la vista actual{search ? ` con la búsqueda “${search}”` : ''} para volver a aplicarla
              cuando quieras, desde cualquier dispositivo.
            </p>
            <Input
              label="Nombre *"
              name="segmentoNombre"
              value={segmentoNombre}
              onChange={(e) => setSegmentoNombre(e.target.value)}
              placeholder="Ej: Clientes con tarjeta"
              required
              autoFocus
            />
            <div className={styles.formActions}>
              <Button type="button" variant="secondary" onClick={() => { setShowGuardarSegmento(false); setSegmentoNombre(''); }}>
                Cancelar
              </Button>
              <Button type="submit" disabled={guardandoSeg || !segmentoNombre.trim()}>
                {guardandoSeg ? 'Guardando...' : 'Guardar'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {cuotaCliente && (
        <Modal title={`Cobrar cuota a ${cuotaCliente.nombre}`} onClose={() => setCuotaCliente(null)}>
          <form onSubmit={registrarCuota} className={styles.form}>
            <div className={styles.formGroup}>
              <label className={styles.label}>Plan / servicio *</label>
              <select className={styles.select} value={cuotaForm.servicioId} onChange={(e) => {
                const sId = e.target.value;
                const s = servicios.find((x) => x.id === Number(sId));
                setCuotaForm({ ...cuotaForm, servicioId: sId, monto: s?.precio || '' });
              }} required>
                <option value="">Seleccionar plan...</option>
                {servicios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre} (${Number(s.precio).toLocaleString('es-AR')})
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.row}>
              <Input label="Monto ($)" type="number" min="0" step="0.01" value={cuotaForm.monto} onChange={(e) => setCuotaForm({ ...cuotaForm, monto: e.target.value })} />
              <div className={styles.formGroup}>
                <label className={styles.label}>Método</label>
                <select className={styles.select} value={cuotaForm.metodo} onChange={(e) => setCuotaForm({ ...cuotaForm, metodo: e.target.value })}>
                  {METODOS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            </div>
            <p className={styles.cuotaHint}>La cuota marca el fin del período según la duración del plan (ej: Mensual = 30 días).</p>
            <div className={styles.formActions}>
              <Button variant="secondary" type="button" onClick={() => setCuotaCliente(null)}>Cancelar</Button>
              <Button type="submit" disabled={cuotaSaving || !cuotaForm.servicioId}>
                {cuotaSaving ? 'Registrando...' : 'Registrar cuota'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {showImport && (
        <Modal title="Importar clientes" size="lg" onClose={cerrarImport}>
          <div className={styles.import}>
            {importResult ? (
              <div className={styles.importResult}>
                <p className={styles.importSummary}>
                  {importResult.guardados === 1 ? 'Guardé 1 cliente.' : `Guardé ${importResult.guardados} clientes.`}
                </p>
                <div className={styles.formActions}>
                  <Button onClick={cerrarImport}>Listo</Button>
                </div>
              </div>
            ) : importRevision ? (
              <div className={styles.importResult}>
                {importRevision.errorIa && (
                  <p className={styles.importAviso}>
                    <span className={styles.importAvisoIcono}>
                      <Icono nombre="alert" size={14} />
                    </span>
                    <span>{importRevision.errorIa}</span>
                  </p>
                )}
                <p className={styles.importSummary}>
                  {importRevision.nuevos.length === 0
                    ? 'No hay clientes nuevos para guardar.'
                    : `Se van a guardar ${importRevision.nuevos.length} de ${importRevision.total}. Todavía no se guardó nada.`}
                </p>
                <BloqueImport titulo="Nuevos" icono="check" items={importRevision.nuevos} detalle={(c) => c.telefono} />
                <BloqueImport titulo="Repetidos, no se guardan" icono="alert" items={importRevision.repetidos} detalle={(c) => c.razon} />
                <BloqueImport titulo="Sin teléfono, no se guardan" icono="x" items={importRevision.sinTelefono} detalle={(c) => c.razon} />
                {importError && <p className={styles.importAviso}>{importError}</p>}
                <div className={styles.formActions}>
                  <Button variant="secondary" onClick={() => setImportRevision(null)} disabled={importing}>
                    Volver
                  </Button>
                  <Button onClick={guardarImport} disabled={importing || importRevision.nuevos.length === 0}>
                    {importing
                      ? 'Guardando...'
                      : importRevision.nuevos.length === 1
                        ? 'Guardar 1 cliente'
                        : `Guardar ${importRevision.nuevos.length} clientes`}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <p className={styles.importHint}>
                  Copiá las columnas de tu Excel (nombre y teléfono) y pegalas acá. También sirve una lista
                  copiada de WhatsApp, un cliente por línea:
                </p>
                <pre className={styles.importExample}>{`Juan García 11 2345 6789
María Pérez +54 9 11 9876 5432
Carla López 351 555 1234`}</pre>
                <textarea
                  className={styles.importTextarea}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="Pegá tu lista acá"
                  rows={8}
                  aria-label="Lista de clientes"
                />
                {importError && <p className={styles.importAviso}>{importError}</p>}
                <div className={styles.formActions}>
                  <Button variant="secondary" onClick={cerrarImport}>Cancelar</Button>
                  <Button onClick={revisarImport} disabled={importing || !importText.trim()}>
                    {importing ? 'Leyendo...' : 'Revisar la lista'}
                  </Button>
                </div>
              </>
            )}
          </div>
        </Modal>
      )}

      <ConfirmDialog
        isOpen={!!clienteABorrar}
        onClose={() => setClienteABorrar(null)}
        onConfirm={handleDelete}
        title="Eliminar cliente"
        nombreEntidad={clienteABorrar?.nombre}
        description="Se borran sus datos de contacto y sus turnos asociados. Esta acción no se puede deshacer."
        confirmLabel="Eliminar"
        variant="danger"
        loading={borrando}
      />
    </div>
  );
}

// Un grupo de la revisión: muestra los primeros 30 y cuántos más hay.
function BloqueImport({ titulo, icono, items, detalle }) {
  if (!items?.length) return null;
  const MAX = 30;
  return (
    <div className={styles.importBlock}>
      <div className={styles.importBlockTitle}>
        <Icono nombre={icono} size={14} /> {titulo}: {items.length}
      </div>
      {items.slice(0, MAX).map((c, i) => (
        <div key={`${c.nombre}-${i}`} className={styles.importItem}>
          {c.nombre}
          {detalle(c) ? ` · ${detalle(c)}` : ''}
        </div>
      ))}
      {items.length > MAX && <div className={styles.importItem}>y {items.length - MAX} más</div>}
    </div>
  );
}
