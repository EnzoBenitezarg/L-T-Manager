'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import SelectBusqueda from '@/components/ui/SelectBusqueda';
import Icono from '@/components/ui/Icono';
import Pill from '@/components/ui/Pill';
import EmptyState from '@/components/ui/EmptyState';
import Skeleton from '@/components/ui/Skeleton';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import MenuAcciones from '@/components/ui/MenuAcciones';
import AIResultBadge from '@/components/negocio/AIResultBadge';
import { toast } from '@/lib/toast';
import { aDatetimeLocal } from '@/lib/fecha';
import styles from './turnos.module.css';

const METODOS = ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA'];

const ESTADOS = {
  PENDIENTE: { label: 'Pendiente', card: 'cardPendiente', tono: 'yellow' },
  COMPLETADO: { label: 'Completado', card: 'cardCompletado', tono: 'green' },
  CANCELADO: { label: 'Cancelado', card: 'cardCancelado', tono: 'neutral' },
  NO_SHOW: { label: 'No asistió', card: 'cardNoShow', tono: 'red' },
};

// Franjas del día para agrupar la agenda
const FRANJAS = [
  { id: 'manana', titulo: 'Mañana', desde: 0, hasta: 12 },
  { id: 'tarde', titulo: 'Tarde', desde: 12, hasta: 19 },
  { id: 'noche', titulo: 'Noche', desde: 19, hasta: 24 },
];

function franjaDe(fecha) {
  const h = new Date(fecha).getHours();
  return FRANJAS.find((f) => h >= f.desde && h < f.hasta) || FRANJAS[FRANJAS.length - 1];
}


const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

function toDateString(date) {
  const d = new Date(date);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split('T')[0];
}

function calcularFin(inicio, duracion) {
  const d = new Date(inicio);
  d.setMinutes(d.getMinutes() + (duracion || 0));
  return d;
}

function aIcsUTC(d) {
  return new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function escaparIcs(texto) {
  return String(texto ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function descargarIcs(t) {
  const inicio = new Date(t.fecha);
  const duracionMin = t.duracionOverride ?? t.servicio?.duracion ?? 0;
  const fin = new Date(inicio.getTime() + duracionMin * 60000);
  const estadoLabel = (ESTADOS[t.estado] || ESTADOS.PENDIENTE).label;
  const servicio = t.servicio?.nombre || 'Servicio';
  const cliente = t.cliente?.nombre || 'Cliente';
  const lineas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ltmanager//LT Manager//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${t.id}-ltmanager@local`,
    `DTSTAMP:${aIcsUTC(new Date())}`,
    `DTSTART:${aIcsUTC(inicio)}`,
    `DTEND:${aIcsUTC(fin)}`,
    `SUMMARY:${escaparIcs(`Turno: ${servicio} — ${cliente}`)}`,
    `DESCRIPTION:${escaparIcs(`${servicio}${t.profesional?.nombre ? ` · ${t.profesional.nombre}` : ''} · Estado: ${estadoLabel}`)}`,
    'LOCATION:',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  const blob = new Blob([lineas.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `turno-${t.id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function ReprogramarForm({ turno, clientes, servicios, profesionales, onSave, onCancel, loading }) {
  const [form, setForm] = useState({
    clienteId: turno.clienteId,
    servicioId: turno.servicioId,
    fecha: aDatetimeLocal(turno.fecha),
    duracionOverride: turno.duracionOverride ? String(turno.duracionOverride) : '',
    profesionalId: turno.profesionalId || '',
  });
  const [servicioSeleccionado, setServicioSeleccionado] = useState(
    () => servicios.find((s) => s.id === turno.servicioId) || null
  );
  const [turnosDelDia, setTurnosDelDia] = useState([]);
  const [moverSerie, setMoverSerie] = useState(false);

  // Cuando cambia la fecha, trae los turnos de ese día para avisar conflictos en vivo
  useEffect(() => {
    if (!form.fecha) return;
    const dia = toDateString(new Date(form.fecha));
    fetch(`/api/turnos?fecha=${dia}`)
      .then((r) => r.json())
      .then(setTurnosDelDia);
  }, [form.fecha]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    if (name === 'servicioId') {
      setServicioSeleccionado(servicios.find((s) => s.id === Number(value)));
    }
  };

  const duracionEfectiva = form.duracionOverride
    ? Number(form.duracionOverride)
    : servicioSeleccionado?.duracion || 0;

  const choque = useMemo(() => {
    if (!form.fecha || !duracionEfectiva) return null;
    const inicio = new Date(form.fecha);
    const fin = calcularFin(inicio, duracionEfectiva);
    const profId = Number(form.profesionalId) || null;
    return (turnosDelDia || []).find((t) => {
      if (t.id === turno.id) return false;
      if (profId && t.profesionalId && profId !== t.profesionalId) return false;
      const tInicio = new Date(t.fecha);
      const tFin = calcularFin(tInicio, t.duracionOverride || t.servicio?.duracion || 0);
      return inicio < tFin && fin > tInicio;
    });
  }, [form.fecha, duracionEfectiva, turnosDelDia, turno.id, form.profesionalId]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(turno.id, {
      fecha: form.fecha,
      clienteId: Number(form.clienteId),
      servicioId: Number(form.servicioId),
      duracionOverride: form.duracionOverride ? Number(form.duracionOverride) : undefined,
      profesionalId: form.profesionalId ? Number(form.profesionalId) : null,
      moverSerie: turno.serieId ? moverSerie : undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <div className={styles.formGroup}>
        <label className={styles.label}>Cliente *</label>
        <SelectBusqueda
          options={clientes.map((c) => ({ id: c.id, nombre: c.nombre, telefono: c.telefono || '' }))}
          valueKey="id"
          labelKey="nombre"
          secondary="telefono"
          placeholder="Seleccionar cliente..."
          searchPlaceholder="Buscar por nombre o teléfono..."
          onSelect={(v) => setForm({ ...form, clienteId: v })}
        />
      </div>
      <div className={styles.formGroup}>
        <label className={styles.label} htmlFor="servicioId">Servicio *</label>
        <select id="servicioId" name="servicioId" value={form.servicioId} onChange={handleChange} required className={styles.select}>
          <option value="">Seleccionar servicio...</option>
          {servicios.map((s) => (
            <option key={s.id} value={s.id}>{s.nombre} — ${Number(s.precio).toLocaleString('es-AR')} ({s.duracion} min)</option>
          ))}
        </select>
      </div>
      <Input
        label="Nueva fecha y hora *"
        name="fecha"
        type="datetime-local"
        value={form.fecha}
        onChange={handleChange}
        required
      />
      <Input
        label={`Duración (min)${servicioSeleccionado ? ` — usual: ${servicioSeleccionado.duracion}` : ''}`}
        name="duracionOverride"
        type="number"
        min="5"
        step="5"
        value={form.duracionOverride}
        onChange={handleChange}
        placeholder="Usar la del servicio si se deja vacío"
      />
      {(profesionales || []).length > 0 && (
        <div className={styles.formGroup}>
          <label className={styles.label}>Profesional</label>
          <select
            className={styles.select}
            value={form.profesionalId}
            onChange={(e) => setForm({ ...form, profesionalId: e.target.value })}
          >
            <option value="">Sin asignar</option>
            {profesionales.filter((p) => p.activo).map((p) => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </select>
        </div>
      )}
      {turno.serieId && (
        <label className={styles.repeticion}>
          <input type="checkbox" checked={moverSerie} onChange={(e) => setMoverSerie(e.target.checked)} />
          <span>Mover <strong>toda</strong> la serie de turnos</span>
        </label>
      )}
      {choque && (
        <div className={styles.conflicto}>
          <strong>Conflicto de horario:</strong> se superpone con
          {choque.cliente?.nombre ? ` ${choque.cliente.nombre}` : ' otro turno'}
          {choque.fecha ? ` (${new Date(choque.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })})` : ''}.
        </div>
      )}
      <div className={styles.formActions}>
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={loading}>{loading ? 'Guardando...' : 'Mover turno'}</Button>
      </div>
    </form>
  );
}

function TurnoForm({ clientes, servicios, profesionales, fechaDefault, turnosDelDia, onSave, onCancel, loading, onCrearCliente }) {
  const [form, setForm] = useState({
    clienteId: '',
    servicioId: '',
    fecha: fechaDefault ? `${fechaDefault}T10:00` : '',
    duracionOverride: '',
    profesionalId: '',
    repetir: false,
    cadaSemanas: '1',
    cantidad: '4',
  });
  const [servicioSeleccionado, setServicioSeleccionado] = useState(null);
  const [crearCliente, setCrearCliente] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoTel, setNuevoTel] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    if (name === 'servicioId') {
      setServicioSeleccionado(servicios.find((s) => s.id === Number(value)));
    }
  };

  const handleChangeForm = (campo, valor) => setForm({ ...form, [campo]: valor });

  // Detección de choque de horarios con otros turnos del día
  const duracionEfectiva = form.duracionOverride ? Number(form.duracionOverride) : servicioSeleccionado?.duracion || 0;
  const choque = useMemo(() => {
    if (!form.fecha || !duracionEfectiva) return null;
    const inicio = new Date(form.fecha);
    const fin = calcularFin(inicio, duracionEfectiva);
    const profId = Number(form.profesionalId) || null;
    return (turnosDelDia || []).find((t) => {
      if (profId && t.profesionalId && profId !== t.profesionalId) return false;
      const tInicio = new Date(t.fecha || t.fecha);
      const tFin = calcularFin(tInicio, t.duracionOverride || t.servicio?.duracion || 0);
      return inicio < tFin && fin > tInicio;
    });
  }, [form.fecha, duracionEfectiva, turnosDelDia, form.profesionalId]);

  const handleSubmit = (e) => { e.preventDefault(); onSave(form); };

  const opcionesClientes = clientes.map((c) => ({
    id: c.id,
    nombre: c.nombre,
    telefono: c.telefono || '',
  }));

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <div className={styles.formGroup}>
        <label className={styles.label}>Cliente *</label>
        {crearCliente ? (
          <div className={styles.crearClienteBox}>
            <Input
              label="Nombre"
              value={nuevoNombre}
              onChange={(e) => setNuevoNombre(e.target.value)}
              placeholder="Nombre del cliente"
              required
            />
            <Input
              label="Teléfono (opcional)"
              value={nuevoTel}
              onChange={(e) => setNuevoTel(e.target.value)}
              placeholder="11 1234-5678"
            />
            <div className={styles.row} style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
              <Button
                type="button"
                size="sm"
                disabled={!nuevoNombre.trim()}
                onClick={async () => {
                  const id = await onCrearCliente({ nombre: nuevoNombre.trim(), telefono: nuevoTel.trim() || null });
                  if (id) {
                    setForm({ ...form, clienteId: id });
                    setCrearCliente(false);
                  }
                }}
              >
                Crear y usar
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setCrearCliente(false)}>Cancelar</Button>
            </div>
          </div>
        ) : (
          <>
            <SelectBusqueda
              options={opcionesClientes}
              valueKey="id"
              labelKey="nombre"
              secondary="telefono"
              placeholder="Seleccionar cliente..."
              searchPlaceholder="Buscar por nombre o teléfono..."
              onSelect={(v) => setForm({ ...form, clienteId: v })}
            />
            <button type="button" className={styles.crearClienteLink} onClick={() => setCrearCliente(true)}>
              + ¿No está? Crear cliente
            </button>
            {form.clienteId && (
              <p className={styles.clienteElegido}>
                <Icono nombre="check" size={14} /> {clientes.find((c) => c.id === Number(form.clienteId))?.nombre}
              </p>
            )}
          </>
        )}
      </div>
      <div className={styles.formGroup}>
        <label className={styles.label} htmlFor="servicioId">Servicio *</label>
        <select id="servicioId" name="servicioId" value={form.servicioId} onChange={handleChange} required className={styles.select}>
          <option value="">Seleccionar servicio...</option>
          {servicios.map((s) => (
            <option key={s.id} value={s.id}>{s.nombre} — ${Number(s.precio).toLocaleString('es-AR')} ({s.duracion} min)</option>
          ))}
        </select>
      </div>
      <Input
        label="Fecha y hora *"
        name="fecha"
        type="datetime-local"
        value={form.fecha}
        onChange={handleChange}
        required
      />
      <Input
        label={`Duración (min)${servicioSeleccionado ? ` — usual: ${servicioSeleccionado.duracion}` : ''}`}
        name="duracionOverride"
        type="number"
        min="5"
        step="5"
        value={form.duracionOverride}
        onChange={handleChange}
        placeholder="Usar la del servicio si se deja vacío"
      />
      {(profesionales || []).length > 0 && (
        <div className={styles.formGroup}>
          <label className={styles.label} htmlFor="profesionalId">Profesional</label>
          <select id="profesionalId" className={styles.select} value={form.profesionalId} onChange={(e) => handleChangeForm('profesionalId', e.target.value)}>
            <option value="">Sin asignar</option>
            {profesionales.filter((p) => p.activo).map((p) => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </select>
        </div>
      )}
      {servicioSeleccionado && (
        <div className={styles.formGroup}>
          <label className={styles.repeticion}>
            <input
              type="checkbox"
              checked={form.repetir}
              onChange={(e) => handleChangeForm('repetir', e.target.checked)}
            />
            <span>Repetir todas las semanas</span>
          </label>
          {form.repetir && (
            <div className={styles.repeticionControles}>
              <select className={styles.select} value={form.cadaSemanas} onChange={(e) => handleChangeForm('cadaSemanas', e.target.value)}>
                <option value="1">Cada 1 semana</option>
                <option value="2">Cada 2 semanas</option>
              </select>
              <select className={styles.select} value={form.cantidad} onChange={(e) => handleChangeForm('cantidad', e.target.value)}>
                <option value="0">Sin límite (semanal fijo)</option>
                {[2, 3, 4, 6, 8, 10, 12].map((n) => (
                  <option key={n} value={n}>{n} turnos</option>
                ))}
              </select>
            </div>
          )}
          <p className={styles.clienteElegido}><Icono nombre="info" size={14} /> La serie crea un turno por semana, con el mismo profesional, en el mismo día y horario.</p>
        </div>
      )}
      {choque && !form.repetir && (
        <div className={styles.conflicto}>
          <strong>Conflicto de horario:</strong> se superpone con
          {choque.cliente?.nombre ? ` ${choque.cliente.nombre}` : ' otro turno'}
          {choque.fecha ? ` (${new Date(choque.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })})` : ''}.
        </div>
      )}
      <div className={styles.formActions}>
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={loading}>{loading ? 'Guardando...' : form.repetir ? 'Guardar serie de turnos' : 'Guardar turno'}</Button>
      </div>
    </form>
  );
}

function BloqueoForm({ onSave, onCancel, loading }) {
  const [form, setForm] = useState({ tipo: 'dia', fecha: toDateString(new Date()), horaInicio: '14:00', horaFin: '15:00', diaSemana: '', motivo: '' });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form);
  };

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <div className={styles.formGroup}>
        <label className={styles.label}>Tipo de bloqueo</label>
        <select className={styles.select} value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
          <option value="dia">Día completo (no laborable)</option>
          <option value="rango">Rango de horas (descanso)</option>
          <option value="semana">Día de la semana recurrente</option>
        </select>
      </div>

      {form.tipo === 'semana' ? (
        <div className={styles.formGroup}>
          <label className={styles.label}>Día de la semana</label>
          <select className={styles.select} value={form.diaSemana} onChange={(e) => setForm({ ...form, diaSemana: e.target.value })}>
            <option value="">Seleccionar día...</option>
            {DIAS.map((d, i) => (
              <option key={i} value={i}>{d}</option>
            ))}
          </select>
        </div>
      ) : (
        <Input
          label={form.tipo === 'rango' ? 'Fecha' : 'Fecha (no laborable)'}
          name="fecha"
          type="date"
          value={form.fecha}
          onChange={(e) => setForm({ ...form, fecha: e.target.value })}
          required
        />
      )}

      {form.tipo === 'rango' && (
        <div className={styles.row}>
          <Input label="Desde" name="horaInicio" type="time" value={form.horaInicio} onChange={(e) => setForm({ ...form, horaInicio: e.target.value })} required />
          <Input label="Hasta" name="horaFin" type="time" value={form.horaFin} onChange={(e) => setForm({ ...form, horaFin: e.target.value })} required />
        </div>
      )}

      <Input label="Motivo (opcional)" name="motivo" value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })} placeholder="Ej: Descanso, almuerzo" />
      <div className={styles.formActions}>
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={loading}>{loading ? 'Guardando...' : 'Guardar bloqueo'}</Button>
      </div>
    </form>
  );
}

export default function TurnosPage() {
  const [turnos, setTurnos] = useState([]);
  const [turnosSemana, setTurnosSemana] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [miembros, setMiembros] = useState([]);
  const [bloqueos, setBloqueos] = useState([]);
  const [espera, setEspera] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showBloqueo, setShowBloqueo] = useState(false);
  const [showEspera, setShowEspera] = useState(false);
  const [view, setView] = useState('dia');
  const [selectedDate, setSelectedDate] = useState(toDateString(new Date()));
  const [selectedMonth, setSelectedMonth] = useState(() => toDateString(new Date()).slice(0, 7));
  const [turnosMes, setTurnosMes] = useState([]);
  const [sugeridoEspera, setSugeridoEspera] = useState(null);
  const [cobroTurno, setCobroTurno] = useState(null);
  const [cobroMonto, setCobroMonto] = useState('');
  const [cobroMetodo, setCobroMetodo] = useState('EFECTIVO');
  const [cobroPropina, setCobroPropina] = useState('');
  const [cobroSaving, setCobroSaving] = useState(false);
  // F21: venta opcional de productos junto al cobro del turno
  const [cobroCatalogo, setCobroCatalogo] = useState([]);
  const [cobroProductos, setCobroProductos] = useState([]);
  const [cobroBusqueda, setCobroBusqueda] = useState('');
  const [cobroProdSel, setCobroProdSel] = useState('');
  const [cobroProdCant, setCobroProdCant] = useState('1');
  const [cobroProdPrecio, setCobroProdPrecio] = useState('');
  const [moverTurno, setMoverTurno] = useState(null);
  const [turnoABorrar, setTurnoABorrar] = useState(null);
  const [bloqueoABorrar, setBloqueoABorrar] = useState(null);
  const [borrando, setBorrando] = useState(false);

  // Parser de reservas por WhatsApp (IA)
  const [showParseo, setShowParseo] = useState(false);
  const [parseoMsg, setParseoMsg] = useState('');
  const [parseoLoading, setParseoLoading] = useState(false);
  const [parseo, setParseo] = useState(null);
  const [parseoError, setParseoError] = useState('');
  const [parseoAdvertencias, setParseoAdvertencias] = useState([]);
  const [parseoSlots, setParseoSlots] = useState([]);
  const [agendando, setAgendando] = useState(false);
  const [parseoAgendado, setParseoAgendado] = useState(null);

  const fetchTurnos = useCallback(async (fecha) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/turnos?fecha=${fecha}`);
      setTurnos(await res.json());
    } catch {
      setTurnos([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchBloqueos = useCallback(async () => {
    try {
      const res = await fetch('/api/bloqueos');
      setBloqueos(await res.json());
    } catch {
      setBloqueos([]);
    }
  }, []);

  const fetchEspera = useCallback(async () => {
    try {
      const res = await fetch('/api/espera');
      setEspera(await res.json());
    } catch {
      setEspera([]);
    }
  }, []);

  const fetchSupport = useCallback(async () => {
    try {
      const [cRes, sRes, mRes] = await Promise.all([fetch('/api/clientes'), fetch('/api/servicios'), fetch('/api/miembros')]);
      setClientes(await cRes.json());
      setServicios(await sRes.json());
      setMiembros(await mRes.json());
    } catch {
      setClientes([]);
      setServicios([]);
      setMiembros([]);
    }
  }, []);

  useEffect(() => { fetchTurnos(selectedDate); }, [fetchTurnos, selectedDate]);
  useEffect(() => { fetchSupport(); fetchBloqueos(); fetchEspera(); }, [fetchSupport, fetchBloqueos, fetchEspera]);

  const handleSave = async (form) => {
    setSaving(true);
    const res = await fetch('/api/turnos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      const d = await res.json();
      toast.error(d.error || 'No se pudo crear el turno');
      setSaving(false);
      return;
    }
    await fetchTurnos(selectedDate);
    await fetchSupport();
    setSaving(false);
    setShowModal(false);
    toast.success('Turno creado');
  };

  const handleCrearCliente = async (datos) => {
    const res = await fetch('/api/clientes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos),
    });
    if (!res.ok) {
      const d = await res.json();
      toast.error(d.error || 'No se pudo crear el cliente');
      return;
    }
    const nuevo = await res.json();
    setClientes((prev) => [...prev, nuevo]);
    toast.success('Cliente creado');
    return nuevo;
  };

  const parsearReserva = async () => {
    setParseoLoading(true);
    setParseoError('');
    setParseo(null);
    setParseoAgendado(null);
    try {
      const res = await fetch('/api/ia/parsear-reserva', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensaje: parseoMsg }),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) {
        setParseoError(d.error || 'No se pudo interpretar el mensaje.');
        setParseoLoading(false);
        return;
      }
      setParseo(d.parseado);
      setParseoAdvertencias(d.advertencias || []);
      setParseoSlots(d.slots || []);
      setParseoLoading(false);
    } catch {
      setParseoError('Error de conexión con el servicio de IA.');
      setParseoLoading(false);
    }
  };

  const agendarParseado = async () => {
    if (!parseo || !parseo.servicioId || !parseo.fecha) {
      setParseoError('Faltan el servicio o la fecha para agendar.');
      return;
    }
    setAgendando(true);
    setParseoError('');
    try {
      let clienteId = parseo.clienteId;
      if (!clienteId) {
        const clienteRes = await fetch('/api/clientes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nombre: parseo.cliente || 'Sin nombre',
            telefono: parseo.telefono || null,
          }),
        });
        if (!clienteRes.ok) {
          const cd = await clienteRes.json();
          setParseoError(cd.error || 'No se pudo crear el cliente.');
          setAgendando(false);
          return;
        }
        const creado = await clienteRes.json();
        clienteId = creado.id;
        setClientes((prev) => [...prev, creado]);
      }

      const fecha = `${parseo.fecha}T${parseo.hora || '12:00'}`;
      const res = await fetch('/api/turnos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clienteId,
          servicioId: parseo.servicioId,
          fecha,
          profesionalId: parseo.profesionalId || null,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setParseoError(d.error || 'No se pudo crear el turno.');
        setAgendando(false);
        return;
      }
      const turno = await res.json();
      setParseoAgendado(turno);
      setAgendando(false);
      await fetchTurnos(selectedDate);
      toast.success('Turno agendado desde el mensaje');
    } catch {
      setParseoError('Error de conexión.');
      setAgendando(false);
    }
  };

  const handleBloqueo = async (form) => {
    setSaving(true);
    await fetch('/api/bloqueos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    await fetchBloqueos();
    setSaving(false);
    setShowBloqueo(false);
  };

  const handleDeleteBloqueo = async () => {
    if (!bloqueoABorrar) return;
    setBorrando(true);
    try {
      await fetch(`/api/bloqueos/${bloqueoABorrar.id}`, { method: 'DELETE' });
      toast.success('Bloqueo eliminado');
      setBloqueoABorrar(null);
      await fetchBloqueos();
    } catch {
      toast.error('No se pudo eliminar el bloqueo');
    } finally {
      setBorrando(false);
    }
  };

  const handleEspera = async (form) => {
    await fetch('/api/espera', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    await fetchEspera();
    setShowEspera(false);
  };

  const handleQuitarEspera = async (id) => {
    await fetch(`/api/espera/${id}`, { method: 'DELETE' });
    await fetchEspera();
  };

  const handleEstado = async (id, estado) => {
    if (estado === 'CANCELADO' && espera.length > 0) {
      setSugeridoEspera(espera[0]);
    }
    await fetch(`/api/turnos/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado }),
    });
    await fetchTurnos(selectedDate);
  };

  const handleMarcarConfirmado = async (id, confirmado) => {
    await fetch(`/api/turnos/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmado }),
    });
    toast.success(confirmado ? 'Turno marcado como confirmado' : 'Confirmación revertida');
    await fetchTurnos(selectedDate);
  };

  const copiarLink = async (t) => {
    const link = `${window.location.origin}/confirmar/${t.tokenConfirmacion}`;
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Link de confirmación copiado');
    } catch {
      toast.info(`Copialo a mano: ${link}`, { duration: 6000 });
    }
  };

  const handleDelete = async () => {
    if (!turnoABorrar) return;
    setBorrando(true);
    try {
      await fetch(`/api/turnos/${turnoABorrar.id}`, { method: 'DELETE' });
      toast.success('Turno eliminado');
      setTurnoABorrar(null);
      await fetchTurnos(selectedDate);
    } catch {
      toast.error('No se pudo eliminar el turno');
    } finally {
      setBorrando(false);
    }
  };

  const handleReprogramar = async (id, form) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/turnos/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error || 'No se pudo reprogramar el turno');
        setSaving(false);
        return;
      }
      await fetchTurnos(selectedDate);
      await fetchSupport();
      setSaving(false);
      setMoverTurno(null);
      toast.success('Turno reprogramado');
    } catch {
      toast.error('Error de conexión');
      setSaving(false);
    }
  };

  // Abrir modal de cobro del turno (cobro publicado al finalizar)
  const abrirCobro = (t) => {
    setCobroTurno(t);
    setCobroMonto(String(Math.max(0, (t.servicio?.precio || 0) - (t.senia || 0))));
    setCobroMetodo('EFECTIVO');
    setCobroPropina('');
    setCobroProductos([]);
    setCobroBusqueda('');
    setCobroProdSel('');
    setCobroProdCant('1');
    setCobroProdPrecio('');
  };

  // F21: catálogo de productos disponible al cobrar (se busca en el modal)
  useEffect(() => {
    let activo = true;
    fetch('/api/productos')
      .then((r) => r.json())
      .then((data) => {
        if (activo && Array.isArray(data)) setCobroCatalogo(data.filter((p) => p.stock > 0));
      })
      .catch(() => {});
    return () => { activo = false; };
  }, []);

  const filtrarProductos = (t) => {
    const q = t.nombre.toLowerCase();
    return t.stock > 0 && (t.nombre.toLowerCase().includes(cobroBusqueda.toLowerCase()));
  };

  const agregarProductoCobro = () => {
    const prod = cobroCatalogo.find((p) => p.id === Number(cobroProdSel));
    if (!prod) {
      toast.error('Elegí un producto');
      return;
    }
    const cantidad = Math.max(1, Math.floor(Number(cobroProdCant) || 1));
    if (cantidad > prod.stock) {
      toast.error(`Stock insuficiente de ${prod.nombre} (${prod.stock})`);
      return;
    }
    const precio = Number(cobroProdPrecio) > 0 ? Math.round(Number(cobroProdPrecio) * 100) / 100 : prod.precio;
    setCobroProductos((prev) => [...prev, { productoId: prod.id, nombre: prod.nombre, cantidad, precio, stock: prod.stock }]);
    setCobroProdSel('');
    setCobroProdCant('1');
    setCobroProdPrecio('');
  };

  const quitarProductoCobro = (idx) => {
    setCobroProductos((prev) => prev.filter((_, i) => i !== idx));
  };

  const cobroProductosSubtotal = cobroProductos.reduce((s, it) => s + it.precio * it.cantidad, 0);

  const cobrarTurno = async (e) => {
    e.preventDefault();
    if (!cobroTurno) return;
    if (!cobroMonto) {
      toast.error('Ingresá el monto a cobrar');
      return;
    }
    setCobroSaving(true);
    try {
      const res = await fetch('/api/cobros', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          turnoId: cobroTurno.id,
          monto: Number(cobroMonto),
          metodo: cobroMetodo,
          propina: Number(cobroPropina) || 0,
          descuento: 0,
          // F21: venta opcional de productos en el mismo comprobante
          productos: cobroProductos.map((it) => ({
            productoId: it.productoId,
            cantidad: it.cantidad,
            precio: it.precio,
          })),
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error || 'No se pudo cobrar');
      } else {
        toast.success(`Cobrado $${Number(cobroMonto).toLocaleString('es-AR')} a ${cobroTurno.cliente?.nombre}`);
        setCobroTurno(null);
      }
      await fetchTurnos(selectedDate);
    } catch {
      toast.error('Error de conexión');
    } finally {
      setCobroSaving(false);
    }
  };

  const marcarDeudaDesdeTurno = async (t) => {
    await fetch('/api/cobros', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turnoId: t.id, accion: 'FALTA_PAGAR' }),
    });
    toast.info(`Marcado como debe: ${t.cliente?.nombre}`);
    await fetchTurnos(selectedDate);
  };

  const navDate = (days) => {
    const d = new Date(selectedDate + 'T12:00:00');
    d.setDate(d.getDate() + days);
    setSelectedDate(toDateString(d));
  };

  const navMonth = (delta) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const displayDate = new Date(selectedDate + 'T12:00:00').toLocaleDateString('es-AR', {
    weekday: 'long', day: 'numeric', month: 'long',
  });

  const displayMonth = (() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
  })();

  const esMesActual = selectedMonth === toDateString(new Date()).slice(0, 7);

  const isToday = selectedDate === toDateString(new Date());

  const bloqueosDelDia = (fechaStr) => {
    const dow = new Date(fechaStr + 'T12:00:00').getDay();
    return bloqueos.filter((b) => {
      const bFecha = b.fecha ? toDateString(new Date(b.fecha)) : null;
      if (b.diaSemana != null) return b.diaSemana === dow;
      if (bFecha === fechaStr) return true;
      return false;
    });
  };

  const diasSemana = [];
  const start = new Date(selectedDate + 'T12:00:00');
  start.setDate(start.getDate() - start.getDay()); // inicio domingo
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    diasSemana.push(toDateString(d));
  }
  const semana = view === 'semana' ? diasSemana : [];

  // Celdas del calendario mensual (mes + celdas vacías de offset)
  const celdasMes = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const primerDia = new Date(y, m - 1, 1).getDay();
    const totalDias = new Date(y, m, 0).getDate();
    const celdas = [];
    for (let i = 0; i < primerDia; i++) celdas.push(null);
    for (let d = 1; d <= totalDias; d++) celdas.push(`${selectedMonth}-${String(d).padStart(2, '0')}`);
    return celdas;
  }, [selectedMonth]);

  useEffect(() => {
    if (view !== 'semana') return;
    Promise.all(semana.map((f) => fetch(`/api/turnos?fecha=${f}`).then((r) => r.json())))
      .then((resultados) => setTurnosSemana(resultados.flat()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, selectedDate]);

  // Agrupa los turnos del día por profesional (carriles de la vista semanal).
  function carrilesPorProfesional(turnosDelDia = []) {
    const mapa = new Map();
    for (const t of turnosDelDia) {
      const clave = t.profesionalId ?? 'sin';
      if (!mapa.has(clave)) {
        mapa.set(clave, {
          id: clave,
          nombre: t.profesional?.nombre || 'Sin profesional',
          color: t.profesional?.color || 'var(--c-text-3)',
          turnos: [],
        });
      }
      mapa.get(clave).turnos.push(t);
    }
    return [...mapa.values()];
  }

  // Arrastrar un turno a otro día de la semana (mantiene la hora).
  async function moverADia(turnoId, fechaDestino) {
    const original = turnosSemana.find((t) => t.id === turnoId);
    if (!original) return;
    const hora = new Date(original.fecha);
    const [anio, mes, dia] = fechaDestino.split('-').map(Number);
    const nueva = new Date(anio, mes - 1, dia, hora.getHours(), hora.getMinutes());
    if (nueva.toDateString() === new Date(original.fecha).toDateString()) return;

    try {
      const res = await fetch(`/api/turnos/${turnoId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fecha: nueva.toISOString() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'No se pudo mover el turno');
        return;
      }
      toast.success('Turno movido');
      const resultados = await Promise.all(
        semana.map((f) => fetch(`/api/turnos?fecha=${f}`).then((r) => r.json()))
      );
      setTurnosSemana(resultados.flat());
    } catch {
      toast.error('Error de conexión');
    }
  }

  useEffect(() => {
    if (view !== 'mes') return;
    const [y, m] = selectedMonth.split('-').map(Number);
    const desde = `${selectedMonth}-01`;
    const ultimoDia = new Date(y, m, 0).getDate();
    const hasta = `${selectedMonth}-${String(ultimoDia).padStart(2, '0')}`;
    fetch(`/api/turnos?desde=${desde}&hasta=${hasta}`)
      .then((r) => r.json())
      .then(setTurnosMes);
  }, [view, selectedMonth]);

  const turnosDeDia = (fecha) => turnosSemana.filter((t) => toDateString(new Date(t.fecha)) === fecha);
  const turnosDeMes = (fecha) => turnosMes.filter((t) => toDateString(new Date(t.fecha)) === fecha);

  const renderTurno = (t) => {
    const fecha = new Date(t.fecha);
    const horaTxt = fecha.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
    const fechaTxt = fecha.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
    const est = ESTADOS[t.estado] || ESTADOS.PENDIENTE;
    const duracion = t.duracionOverride ?? t.servicio?.duracion ?? 0;
    const waBase = t.cliente?.telefono ? t.cliente.telefono.replace(/[^\d]/g, '') : null;
    const waConfirmar = waBase
      ? `https://wa.me/${waBase}?text=${encodeURIComponent(`Hola ${t.cliente.nombre}, te confirmo tu turno de ${t.servicio?.nombre || 'tu turno'} para ${fechaTxt} a las ${horaTxt}hs${t.tokenConfirmacion ? `. Confirmá tu turno acá: ${window.location.origin}/confirmar/${t.tokenConfirmacion}` : ''}.`)}`
      : null;
    const waRecordar = waBase
      ? `https://wa.me/${waBase}?text=${encodeURIComponent(`Hola ${t.cliente.nombre}! Te recuerdo tu turno de ${t.servicio?.nombre || 'tu turno'} el ${fechaTxt} a las ${horaTxt}hs.`)}`
      : null;
    const activo = t.estado === 'PENDIENTE';
    const puedeReagendar = t.estado !== 'COMPLETADO' && t.estado !== 'CANCELADO';

    const acciones = [
      puedeReagendar && { id: 'reagendar', label: 'Reagendar', icono: 'edit', onClick: () => setMoverTurno(t) },
      waRecordar && { id: 'recordar', label: 'Recordar por WhatsApp', icono: 'send', onClick: () => window.open(waRecordar, '_blank', 'noopener,noreferrer') },
      activo && t.tokenConfirmacion && { id: 'link', label: 'Copiar link de confirmación', icono: 'link', onClick: () => copiarLink(t) },
      activo && !t.confirmado && { id: 'confirmado', label: 'Marcar confirmado', icono: 'check', onClick: () => handleMarcarConfirmado(t.id, true) },
      activo && { id: 'hecho', label: 'Marcar hecho sin cobrar', icono: 'check', onClick: () => handleEstado(t.id, 'COMPLETADO') },
      activo && { id: 'debe', label: 'Marcar como debe', icono: 'clock', onClick: () => marcarDeudaDesdeTurno(t) },
      (t.estado === 'PENDIENTE' || t.estado === 'COMPLETADO') && { id: 'noshow', label: 'No asistió', icono: 'moon', onClick: () => handleEstado(t.id, 'NO_SHOW') },
      activo && { id: 'cancelar', label: 'Cancelar turno', icono: 'x', tono: 'danger', onClick: () => handleEstado(t.id, 'CANCELADO') },
      t.estado !== 'NO_SHOW' && { id: 'ics', label: 'Descargar .ics', icono: 'download', onClick: () => descargarIcs(t) },
      { id: 'borrar', label: 'Eliminar turno', icono: 'trash', tono: 'danger', onClick: () => setTurnoABorrar(t) },
    ].filter(Boolean);

    return (
      <article key={t.id} className={`${styles.turnoCard} ${styles[est.card]}`}>
        <div className={styles.turnoHora}>
          <span className={styles.horaInicio}>{horaTxt}</span>
        </div>

        <div className={styles.turnoInfo}>
          <div className={styles.turnoLinea}>
            <span className={styles.turnoCliente}>{t.cliente?.nombre}</span>
            <Pill tone={est.tono}>{est.label}</Pill>
            {t.confirmado && t.estado === 'PENDIENTE' && <Pill tone="accent">Confirmado</Pill>}
            {t.estado === 'CANCELADO' && t.canceladoMotivo === 'SENA_NO_PAGADA' && (
              <Pill tone="red">Seña no pagada</Pill>
            )}
          </div>
          <div className={styles.turnoServicio}>
            {t.servicio?.nombre} · ${Number(t.servicio?.precio || 0).toLocaleString('es-AR')}
            {duracion > 0 && ` · ${duracion} min`}
            {t.profesional?.id && (
              <span className={styles.profBadge} style={{ borderLeftColor: t.profesional?.color || 'currentColor' }}>
                {t.profesional?.nombre}
              </span>
            )}
            {t.serieId && <span className={styles.serieBadge}><Icono nombre="refresh" size={12} /> Serie</span>}
          </div>
          {t.cliente?.telefono && (
            <a href={`tel:${t.cliente.telefono}`} className={styles.turnoTel}>
              <Icono nombre="phone" size={13} /> {t.cliente.telefono}
            </a>
          )}
        </div>

        <div className={styles.turnoRight}>
          {activo && !t.confirmado && waConfirmar && (
            <a className={styles.ctaWa} href={waConfirmar} target="_blank" rel="noopener noreferrer">
              <Icono nombre="whatsapp" size={15} /> Confirmar
            </a>
          )}
          {activo && (t.confirmado || !waConfirmar) && (
            <Button variant="ghostGreen" size="sm" onClick={() => abrirCobro(t)}>
              <Icono nombre="cash" size={15} /> Cobrar
            </Button>
          )}
          <MenuAcciones items={acciones} label={`Acciones del turno de ${t.cliente?.nombre || 'cliente'}`} />
        </div>
      </article>
    );
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Turnos"
        subtitle={`${turnos.length} turno${turnos.length !== 1 ? 's' : ''} en este día`}
        action={
          <div className={styles.headerActions}>
            <Button variant="ghost" onClick={() => { setParseoMsg(''); setParseo(null); setParseoError(''); setShowParseo(true); }}>
              <Icono nombre="sparkles" size={15} /> Desde WhatsApp
            </Button>
            <Button onClick={() => setShowModal(true)}><Icono nombre="plus" size={16} /> Nuevo turno</Button>
          </div>
        }
      />

      {/* View toggle + Date Navigator */}
      <div className={styles.toolbar}>
        <div className={styles.viewToggle} role="tablist" aria-label="Cambiar vista">
          <button
            role="tab"
            aria-selected={view === 'dia'}
            className={`${styles.viewBtn} ${view === 'dia' ? styles.viewActive : ''}`}
            onClick={() => setView('dia')}
          >
            <span className={styles.viewIcon}><Icono nombre="calendar" size={16} /></span>
            <span>Día</span>
          </button>
          <button
            role="tab"
            aria-selected={view === 'semana'}
            className={`${styles.viewBtn} ${view === 'semana' ? styles.viewActive : ''}`}
            onClick={() => setView('semana')}
          >
            <span className={styles.viewIcon}><Icono nombre="calendarRange" size={16} /></span>
            <span>Semana</span>
          </button>
          <button
            role="tab"
            aria-selected={view === 'mes'}
            className={`${styles.viewBtn} ${view === 'mes' ? styles.viewActive : ''}`}
            onClick={() => setView('mes')}
          >
            <span className={styles.viewIcon}><Icono nombre="calendar" size={16} /></span>
            <span>Mes</span>
          </button>
        </div>

        {view !== 'mes' ? (
          <div className={styles.dateNav}>
            <button className={styles.dateBtn} onClick={() => navDate(view === 'semana' ? -7 : -1)} aria-label={view === 'semana' ? 'Semana anterior' : 'Día anterior'}><Icono nombre="chevronLeft" size={18} /></button>
            <div className={styles.dateDisplay}>
              <span className={styles.dateStr}>{displayDate}</span>
              {isToday && view === 'dia' && <span className={styles.todayBadge}>Hoy</span>}
            </div>
            <button className={styles.dateBtn} onClick={() => navDate(view === 'semana' ? 7 : 1)} aria-label={view === 'semana' ? 'Semana siguiente' : 'Día siguiente'}><Icono nombre="chevronRight" size={18} /></button>
            <button className={styles.todayBtn} onClick={() => setSelectedDate(toDateString(new Date()))}>Hoy</button>
          </div>
        ) : (
          <div className={styles.dateNav}>
            <button className={styles.dateBtn} onClick={() => navMonth(-1)} aria-label="Mes anterior"><Icono nombre="chevronLeft" size={18} /></button>
            <div className={styles.dateDisplay}>
              <span className={styles.dateStr}>{displayMonth}</span>
              {esMesActual && <span className={styles.todayBadge}>Este mes</span>}
            </div>
            <button className={styles.dateBtn} onClick={() => navMonth(1)} aria-label="Mes siguiente"><Icono nombre="chevronRight" size={18} /></button>
            <button className={styles.todayBtn} onClick={() => setSelectedMonth(toDateString(new Date()).slice(0, 7))}>Hoy</button>
          </div>
        )}

        <Button variant="secondary" size="sm" onClick={() => setShowBloqueo(true)}><Icono nombre="lock" size={16} /> Bloqueo</Button>
      </div>

      {/* Lista de espera access */}
      <div className={styles.esperaBar}>
        <button className={styles.esperaBarBtn} onClick={() => setShowEspera(true)}>
          <Icono nombre="fileText" size={16} /> Lista de espera ({espera.length})
        </button>
      </div>

      {loading ? (
        <div className={styles.agenda} aria-hidden="true">
          <div className={styles.turnosList}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={styles.turnoSkeleton}>
                <Skeleton width="3.25rem" height="1.1rem" />
                <div className={styles.skeletonInfo}>
                  <Skeleton width={i % 2 === 0 ? '40%' : '55%'} height="0.9rem" />
                  <Skeleton width="70%" height="0.75rem" />
                </div>
                <Skeleton width="96px" height="34px" radius="var(--r-md)" />
              </div>
            ))}
          </div>
        </div>
      ) : view === 'semana' ? (
        <div className={styles.semanaGrid}>
          {semana.map((fecha) => {
            const dia = new Date(fecha + 'T12:00:00').getDay();
            const turnosDia = turnosDeDia(fecha);
            const bloqueosDia = bloqueosDelDia(fecha);
            const esHoy = fecha === toDateString(new Date());
            return (
              <Card
                key={fecha}
                className={`${styles.semanaDia} ${esHoy ? styles.semanaHoy : ''}`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = Number(e.dataTransfer.getData('text/plain'));
                  if (id) moverADia(id, fecha);
                }}
              >
                <div className={styles.semanaHeader}>
                  <div className={styles.semanaDiaNombre}>{DIAS[dia]}</div>
                  <div className={styles.semanaDiaNum}>{new Date(fecha + 'T12:00:00').getDate()}</div>
                </div>
                <div className={styles.semanaTurns}>
                  {bloqueosDia.length > 0 && (
                    <div className={styles.semanaBloqueo}><Icono nombre="lock" size={12} /> No laborable</div>
                  )}
                  {turnosDia.length === 0 && !bloqueosDia.length ? (
                    <div className={styles.semanaVacio}>—</div>
                  ) : (
                    carrilesPorProfesional(turnosDia).map((carril) => (
                      <div key={carril.id} className={styles.semanaCarril}>
                        <div className={styles.semanaCarrilHead}>
                          <span className={styles.semanaCarrilDot} style={{ background: carril.color }} />
                          {carril.nombre}
                        </div>
                        {carril.turnos.map((t) => (
                          <div
                            key={t.id}
                            draggable
                            onDragStart={(e) => e.dataTransfer.setData('text/plain', String(t.id))}
                            title="Arrastrá para moverlo a otro día"
                            className={`${styles.semanaTurno} ${styles[ESTADOS[t.estado]?.card] || ''}`}
                          >
                            <span className={styles.semanaHora}>{new Date(t.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}</span>
                            <span className={styles.semanaCliente}>{t.cliente?.nombre}</span>
                          </div>
                        ))}
                      </div>
                    ))
                  )}
                </div>
                <button className={styles.semanaAgregar} aria-label={`Agendar turno el ${new Date(fecha + 'T12:00:00').toLocaleDateString('es-AR')}`} onClick={() => { setSelectedDate(fecha); setView('dia'); setShowModal(true); }}><Icono nombre="plus" size={16} /></button>
              </Card>
            );
          })}
        </div>
      ) : view === 'mes' ? (
        <div className={styles.calendar}>
          <div className={styles.calendarHead}>
            {['D', 'L', 'M', 'M', 'J', 'V', 'S'].map((letra, i) => (
              <div key={i} className={styles.calendarHeadCell}>{letra}</div>
            ))}
          </div>
          <div className={styles.calendarGrid}>
            {celdasMes.map((fecha, i) => {
              if (!fecha) return <div key={`v${i}`} className={styles.calendarCellEmpty} />;
              const dia = new Date(fecha + 'T12:00:00').getDate();
              const turnosDia = turnosDeMes(fecha);
              const esHoy = fecha === toDateString(new Date());
              const bloqueado = bloqueosDelDia(fecha).length > 0;
              return (
                <button key={fecha} className={`${styles.calendarCell} ${esHoy ? styles.calendarHoy : ''} ${bloqueado ? styles.calendarBloqueado : ''}`} onClick={() => { setSelectedDate(fecha); setView('dia'); }}>
                  <span className={styles.calendarNum}>{dia}</span>
                  <div className={styles.calendarDots}>
                    {turnosDia.length > 0 && <span className={styles.calendarCount}>{turnosDia.length}</span>}
                    {bloqueado && <span className={styles.calendarLock}><Icono nombre="lock" size={12} /></span>}
                  </div>
                </button>
              );
            })}
          </div>
          <div className={styles.mesLeyenda}>
            {Object.entries(ESTADOS).map(([k, e]) => (
              <span key={k} className={styles.leyendaItem}>
                <span className={`${styles.leyendaPunto} ${styles[e.card]}`} aria-hidden="true" />
                {e.label}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className={styles.dayContent}>
          {/* Bloqueos del día */}
          {bloqueosDelDia(selectedDate).map((b) => (
            <Card key={b.id} className={styles.bloqueoCard}>
              <div className={styles.bloqueoInfo}>
                <span className={styles.bloqueoIcon}><Icono nombre="lock" size={14} /></span>
                <div>
                  <div className={styles.bloqueoTitulo}>{b.diaSemana != null ? `No laborable: ${DIAS[b.diaSemana]}` : b.horaInicio ? `Bloqueado de ${b.horaInicio} a ${b.horaFin}` : 'Día no laborable'}</div>
                  {b.motivo && <div className={styles.bloqueoMotivo}>{b.motivo}</div>}
                </div>
              </div>
              <Button variant="ghostRed" size="sm" onClick={() => setBloqueoABorrar(b)}>Eliminar</Button>
            </Card>
          ))}

          {turnos.length === 0 ? (
            <EmptyState
              icono="calendar"
              titulo="Sin turnos este día"
              detalle="Agendá un turno o movete a otro día desde el navegador de arriba."
            >
              <Button onClick={() => setShowModal(true)}><Icono nombre="plus" size={16} /> Agendar turno</Button>
            </EmptyState>
          ) : (
            <div className={styles.agenda}>
              {FRANJAS.map((f) => {
                const delFranja = turnos.filter((t) => franjaDe(t.fecha).id === f.id);
                if (delFranja.length === 0) return null;
                return (
                  <section key={f.id} className={styles.franja}>
                    <header className={styles.franjaHeader}>
                      <h3 className={styles.franjaTitulo}>{f.titulo}</h3>
                      <span className={styles.franjaCount}>
                        {delFranja.length} turno{delFranja.length !== 1 ? 's' : ''}
                      </span>
                    </header>
                    <div className={styles.turnosList}>
                      {delFranja.map((t) => renderTurno(t))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Sugerencia de lista de espera al cancelar */}
      {sugeridoEspera && (
        <Modal title="¿Llamar a alguien de la lista de espera?" onClose={() => setSugeridoEspera(null)}>
          <div className={styles.sugerencia}>
            <p>Se canceló un turno. Hay gente esperando:</p>
            <div className={styles.sugeridoCliente}>{sugeridoEspera.cliente?.nombre}</div>
            {sugeridoEspera.cliente?.telefono && (
              <a
                className={styles.waBtn}
                href={`https://wa.me/${sugeridoEspera.cliente.telefono.replace(/[^\d]/g, '')}?text=${encodeURIComponent(`Hola ${sugeridoEspera.cliente.nombre}, se liberó un turno. ¿Te interesa?`)}`}
                target="_blank" rel="noopener noreferrer"
              >
                <Icono nombre="whatsapp" size={16} /> Llamar por WhatsApp
              </a>
            )}
            <div className={styles.formActions} style={{ marginTop: '0.75rem' }}>
              <Button variant="secondary" onClick={() => { handleQuitarEspera(sugeridoEspera.id); setSugeridoEspera(null); }}>Ya lo llamé, quitar</Button>
              <Button variant="ghost" onClick={() => setSugeridoEspera(null)}>Cerrar</Button>
            </div>
          </div>
        </Modal>
      )}

      {showParseo && (
        <Modal title="Agendar desde WhatsApp" onClose={() => setShowParseo(false)}>
          <div className={styles.parseoBox}>
            <label className={styles.label}>Pegá el mensaje del cliente</label>
            <textarea
              className={styles.parseoTextarea}
              value={parseoMsg}
              onChange={(e) => { setParseoMsg(e.target.value); setParseo(null); }}
              placeholder={'"Hola, querés turno mañana a las 5 de la tarde para un corte con barba? Soy Juan, 11 5555 5555"'}
              rows={3}
            />
            <Button variant="secondary" onClick={parsearReserva} disabled={parseoLoading || !parseoMsg.trim()}>
              <Icono nombre="sparkles" size={15} /> {parseoLoading ? 'Interpretando...' : 'Interpretar mensaje'}
            </Button>

            {parseoError && <div className={styles.parseoError}>{parseoError}</div>}

            {parseo && !parseoAgendado && (
              <div className={styles.parseoResultado}>
                <div className={styles.parseoIaRow}>
                  <AIResultBadge detalle="Carga asistida por IA: revisá los datos antes de agendar" />
                  <span className={styles.parseoIaHint}>Revisá los datos antes de agendar.</span>
                </div>
                <div className={styles.parseoLine}>
                  <span className={styles.parseoKey}>Cliente</span>
                  <span>{parseo.cliente || 'No detectado'}{parseo.clienteExistente ? ' (ya existe)' : parseo.telefono ? ' (se creará)' : ''}</span>
                </div>
                <div className={styles.parseoLine}>
                  <span className={styles.parseoKey}>Servicio</span>
                  <span>{parseo.servicio || 'No detectado'}</span>
                </div>
                <div className={styles.parseoLine}>
                  <span className={styles.parseoKey}>Fecha</span>
                  <span>{parseo.fecha ? new Date(`${parseo.fecha}T00:00:00`).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }) : 'No detectada'}</span>
                </div>
                <div className={styles.parseoLine}>
                  <span className={styles.parseoKey}>Hora</span>
                  <span>{parseo.hora || 'No detectada'}</span>
                </div>
                {parseo.notas && (
                  <div className={styles.parseoLine}>
                    <span className={styles.parseoKey}>Notas</span>
                    <span>{parseo.notas}</span>
                  </div>
                )}
                {parseoAdvertencias.length > 0 && (
                  <div className={styles.parseoAdvertencias}>
                    {parseoAdvertencias.map((a, i) => (
                      <div key={i} className={styles.parseoAdvertencia}><Icono nombre="alert" size={13} /> {a}</div>
                    ))}
                  </div>
                )}
                {parseo.servicioId && !parseo.hora && parseoSlots.length > 0 && (
                  <div className={styles.parseoSlots}>
                    <div className={styles.parseoKey}>Horarios libres: {parseoSlots.join(' · ')}</div>
                  </div>
                )}
                <div className={styles.formActions}>
                  <Button variant="primary" onClick={agendarParseado} disabled={agendando || !parseo.servicioId}>
                    {agendando ? 'Agendando...' : 'Agendar turno'}
                  </Button>
                  <Button variant="ghost" onClick={() => setShowParseo(false)}>Cerrar</Button>
                </div>
              </div>
            )}

            {parseoAgendado && (
              <div className={styles.parseoOk}>
                <span className={styles.parseoOkTitulo}><Icono nombre="check" size={15} /> Turno creado</span>
                {parseoAgendado.cliente?.nombre} · {parseoAgendado.servicio?.nombre} ·{' '}
                {new Date(parseoAgendado.fecha).toLocaleString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
                <div className={styles.formActions}>
                  <Button variant="primary" onClick={() => setShowParseo(false)}>Listo</Button>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {showModal && (
        <Modal title="Nuevo turno" onClose={() => setShowModal(false)}>
          <TurnoForm
            clientes={clientes}
            servicios={servicios}
            profesionales={miembros}
            fechaDefault={selectedDate}
            turnosDelDia={turnos}
            onSave={handleSave}
            onCancel={() => setShowModal(false)}
            onCrearCliente={handleCrearCliente}
            loading={saving}
          />
        </Modal>
      )}

      {showBloqueo && (
        <Modal title="Bloquear horario" onClose={() => setShowBloqueo(false)}>
          <BloqueoForm onSave={handleBloqueo} onCancel={() => setShowBloqueo(false)} loading={saving} />
        </Modal>
      )}

      {moverTurno && (
        <Modal title={`Reprogramar turno de ${moverTurno.cliente?.nombre || 'cliente'}`} onClose={() => setMoverTurno(null)}>
          <ReprogramarForm
            turno={moverTurno}
            clientes={clientes}
            servicios={servicios}
            profesionales={miembros}
            onSave={handleReprogramar}
            onCancel={() => setMoverTurno(null)}
            loading={saving}
          />
        </Modal>
      )}

      {showEspera && (
        <Modal title={`Lista de espera (${espera.length})`} size="lg" onClose={() => setShowEspera(false)}>
          <EsperaPanel clientes={clientes} espera={espera} onAdd={handleEspera} onRemove={handleQuitarEspera} />
        </Modal>
      )}

      <ConfirmDialog
        isOpen={!!turnoABorrar}
        onClose={() => setTurnoABorrar(null)}
        onConfirm={handleDelete}
        title="Eliminar turno"
        nombreEntidad={turnoABorrar?.cliente?.nombre}
        description="El turno se borra de la agenda y del historial del cliente. No se puede deshacer."
        confirmLabel="Eliminar"
        variant="danger"
        loading={borrando}
      />

      <ConfirmDialog
        isOpen={!!bloqueoABorrar}
        onClose={() => setBloqueoABorrar(null)}
        onConfirm={handleDeleteBloqueo}
        title="Eliminar bloqueo"
        description="El horario vuelve a quedar disponible para agendar."
        confirmLabel="Eliminar"
        variant="danger"
        loading={borrando}
      />

      {cobroTurno && (
        <Modal title={`Cobrar a ${cobroTurno.cliente?.nombre}`} onClose={() => setCobroTurno(null)}>
          <form onSubmit={cobrarTurno} className={styles.form}>
            <div className={styles.cobroServicio}>
              {cobroTurno.servicio?.nombre} · {new Date(cobroTurno.fecha).toLocaleDateString('es-AR')} {new Date(cobroTurno.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}
            </div>
            <Input
              label="Monto ($) *"
              type="number"
              min="0"
              step="0.01"
              value={cobroMonto}
              onChange={(e) => setCobroMonto(e.target.value)}
              required
            />
            <div className={styles.row}>
              <Input
                label="Propina ($)"
                type="number"
                min="0"
                step="0.01"
                value={cobroPropina}
                onChange={(e) => setCobroPropina(e.target.value)}
              />
              <div className={styles.formGroup}>
                <label className={styles.label}>Método *</label>
                <select className={styles.select} value={cobroMetodo} onChange={(e) => setCobroMetodo(e.target.value)}>
                  {METODOS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            </div>
            {cobroCatalogo.length > 0 && (
              <div className={styles.cobroProductos}>
                <div className={styles.cobroProductosTitulo}>¿Vender productos? <span className={styles.cobroProductosOpc}>opcional</span></div>
                <div className={styles.row}>
                  <div className={styles.formGroup}>
                    <label className={styles.label}>Producto</label>
                    <input
                      className={styles.input}
                      list="cobro-productos"
                      placeholder="Buscar..."
                      value={cobroBusqueda}
                      onChange={(e) => { setCobroBusqueda(e.target.value); setCobroProdSel(''); }}
                    />
                    <datalist id="cobro-productos">
                      {cobroCatalogo.filter(filtrarProductos).map((p) => (
                        <option key={p.id} value={p.id}>{p.nombre} · ${Number(p.precio).toLocaleString('es-AR')} · stock {p.stock}</option>
                      ))}
                    </datalist>
                  </div>
                  <div className={styles.formGroup}>
                    <label className={styles.label}>Cant.</label>
                    <input
                      className={styles.input}
                      type="number"
                      min="1"
                      value={cobroProdCant}
                      onChange={(e) => setCobroProdCant(e.target.value)}
                    />
                  </div>
                </div>
                <div className={styles.row}>
                  <div className={styles.formGroup}>
                    <label className={styles.label}>Precio ($)</label>
                    <input
                      className={styles.input}
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="unitario (default)"
                      value={cobroProdPrecio}
                      onChange={(e) => setCobroProdPrecio(e.target.value)}
                    />
                  </div>
                  <div className={styles.cobroProductosAdd}>
                    <Button type="button" variant="ghost" onClick={agregarProductoCobro}>
                      <Icono nombre="plus" size={16} /> Agregar
                    </Button>
                  </div>
                </div>
                {cobroProductos.length > 0 && (
                  <div className={styles.cobroProductosList}>
                    {cobroProductos.map((it, idx) => (
                      <div key={`${it.productoId}-${idx}`} className={styles.cobroProductosItem}>
                        <span className={styles.cobroProductosNombre}>{it.cantidad} × {it.nombre}</span>
                        <span className={styles.cobroProductosMonto}>${(it.precio * it.cantidad).toLocaleString('es-AR')}</span>
                        <Button variant="ghostRed" size="iconSm" type="button" onClick={() => quitarProductoCobro(idx)} title="Quitar" aria-label={`Quitar ${it.nombre}`}>
                          <Icono nombre="trash" size={14} />
                        </Button>
                      </div>
                    ))}
                    <div className={styles.cobroProductosTotal}>
                      Productos: <strong>${cobroProductosSubtotal.toLocaleString('es-AR')}</strong>
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className={styles.formActions}>
              <Button type="button" variant="ghost" onClick={() => { marcarDeudaDesdeTurno(cobroTurno); setCobroTurno(null); }} disabled={cobroSaving}>
                Marcar como debe
              </Button>
              <Button type="submit" disabled={cobroSaving || !cobroMonto}>
                {cobroSaving ? 'Cobrando...' : (<><Icono nombre="cash" size={16} /> Cobrar y completar</>)}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function EsperaPanel({ clientes, espera, onAdd, onRemove }) {
  const [clienteId, setClienteId] = useState('');
  const [texto, setTexto] = useState('');

  return (
    <div>
      <div className={styles.form}>
        <SelectBusqueda
          label="Cliente en espera *"
          options={clientes.map((c) => ({ id: c.id, nombre: c.nombre, telefono: c.telefono || '' }))}
          valueKey="id"
          labelKey="nombre"
          secondary="telefono"
          placeholder="Seleccionar cliente..."
          searchPlaceholder="Buscar cliente..."
          onSelect={(v) => setClienteId(v)}
        />
        {clienteId && (
          <p className={styles.clienteElegido}><Icono nombre="check" size={14} /> {clientes.find((c) => c.id === Number(clienteId))?.nombre}</p>
        )}
        <Input label="Nota (opcional)" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ej: prefiere sábado a la tarde" />
        <div className={styles.formActions}>
          <Button onClick={() => { if (clienteId) { onAdd({ clienteId, texto }); setClienteId(''); setTexto(''); } }}>
            <Icono nombre="plus" size={16} /> Agregar a la espera
          </Button>
        </div>
      </div>

      <div className={styles.esperaList}>
        {espera.length === 0 ? (
          <EmptyState
            icono="clock"
            titulo="Nadie en la lista de espera"
            detalle="Sumá clientes que quieren un turno y avisales cuando se libere un horario."
          />
        ) : (
          espera.map((e) => (
            <div key={e.id} className={styles.esperaItem}>
              <div className={styles.esperaPos}>{espera.indexOf(e) + 1}</div>
              <div className={styles.esperaInfo}>
                <div className={styles.esperaNombre}>{e.cliente?.nombre}</div>
                {e.texto && <div className={styles.esperaTexto}>{e.texto}</div>}
              </div>
              {e.cliente?.telefono && (
                <a className={styles.waLink} href={`https://wa.me/${e.cliente.telefono.replace(/[^\d]/g, '')}`} target="_blank" rel="noopener noreferrer" aria-label={`Escribir a ${e.cliente.nombre} por WhatsApp`}><Icono nombre="whatsapp" size={16} /></a>
              )}
              <Button variant="ghostRed" size="iconSm" onClick={() => onRemove(e.id)} title="Quitar de la lista de espera" aria-label={`Quitar a ${e.cliente?.nombre || 'este cliente'} de la lista de espera`}><Icono nombre="trash" size={16} /></Button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
