'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Icono from '@/components/ui/Icono';
import EmptyState from '@/components/ui/EmptyState';
import Skeleton from '@/components/ui/Skeleton';
import { toast } from '@/lib/toast';
import MembresiaCard from '@/components/negocio/MembresiaCard';
import styles from './membresias.module.css';

const FILTROS = [
  { key: 'TODAS', label: 'Todas' },
  { key: 'AL_DIA', label: 'Activas' },
  { key: 'POR_VENCER', label: 'Por vencer' },
  { key: 'VENCIDO', label: 'Vencidas' },
  { key: 'SIN_PLAN', label: 'Sin plan' },
];

const fechaHora = (d) =>
  new Date(d).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });

const hoyISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const FORM_VACIO = { clienteId: '', servicioId: '', inicio: hoyISO(), cobrar: true, metodo: 'EFECTIVO' };

export default function MembresiasPage() {
  const [rubro, setRubro] = useState(null);
  const [clientes, setClientes] = useState([]);
  const [checkIns, setCheckIns] = useState([]);
  const [cuotas, setCuotas] = useState(null);
  const [planes, setPlanes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState('TODAS');
  const [registrando, setRegistrando] = useState(null);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(FORM_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [generando, setGenerando] = useState(false);

  const fetchTodo = useCallback(async () => {
    setLoading(true);
    try {
      const [resActivo, resClientes, resCheckins, resCuotas, resServicios] = await Promise.all([
        fetch('/api/negocios/activo'),
        fetch('/api/clientes'),
        fetch('/api/checkin'),
        fetch('/api/cuotas'),
        fetch('/api/servicios'),
      ]);
      const activo = resActivo.ok ? await resActivo.json() : null;
      const cli = resClientes.ok ? await resClientes.json() : [];
      const chk = resCheckins.ok ? await resCheckins.json() : [];
      const cts = resCuotas.ok ? await resCuotas.json() : null;
      const srv = resServicios.ok ? await resServicios.json() : [];
      setRubro(activo?.negocio?.rubro || null);
      setClientes(Array.isArray(cli) ? cli : []);
      setCheckIns(Array.isArray(chk) ? chk : []);
      setCuotas(cts && !cts.error ? cts : null);
      setPlanes(Array.isArray(srv) ? srv.filter((s) => Number(s.duracion) >= 1) : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchTodo(); }, [fetchTodo]);

  const ultimoPorCliente = useMemo(() => {
    const mapa = new Map();
    for (const c of checkIns) if (!mapa.has(c.clienteId)) mapa.set(c.clienteId, c);
    return mapa;
  }, [checkIns]);

  const registrar = async (cliente) => {
    setRegistrando(cliente.id);
    try {
      const res = await fetch('/api/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clienteId: cliente.id }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || 'No se pudo registrar el ingreso');
      } else {
        toast.success(`Ingreso registrado: ${cliente.nombre}`);
        await fetchTodo();
      }
    } catch {
      toast.error('Error de conexión');
    } finally {
      setRegistrando(null);
    }
  };

  const crearMembresia = async (e) => {
    e.preventDefault();
    if (!form.clienteId || !form.servicioId) {
      toast.error('Elegí el socio y el plan');
      return;
    }
    setGuardando(true);
    try {
      const res = await fetch('/api/membresias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clienteId: Number(form.clienteId),
          servicioId: Number(form.servicioId),
          inicio: form.inicio,
          cobrar: form.cobrar,
          metodo: form.metodo,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || 'No se pudo crear la membresía');
        return;
      }
      toast.success(form.cobrar ? 'Membresía creada y cobrada' : 'Membresía creada');
      setModal(false);
      setForm(FORM_VACIO);
      await fetchTodo();
    } catch {
      toast.error('Error de conexión');
    } finally {
      setGuardando(false);
    }
  };

  const generarCuotas = async () => {
    setGenerando(true);
    try {
      const res = await fetch('/api/cuotas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || 'No se pudieron generar las cuotas');
        return;
      }
      toast.success(
        d.generadas
          ? `${d.generadas} cuotas generadas${d.yaExistian ? ` · ${d.yaExistian} ya existían` : ''}`
          : 'Las cuotas de este mes ya estaban generadas'
      );
      await fetchTodo();
    } catch {
      toast.error('Error de conexión');
    } finally {
      setGenerando(false);
    }
  };

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return clientes.filter((c) => {
      if (q && !c.nombre.toLowerCase().includes(q)) return false;
      if (filtro === 'SIN_PLAN') return !c.membresia;
      if (filtro === 'TODAS') return true;
      return c.membresia?.estado === filtro;
    });
  }, [clientes, busqueda, filtro]);

  if (rubro && rubro !== 'GIMNASIO') {
    return (
      <div className={styles.page}>
        <PageHeader title="Membresías" subtitle="Control de cuotas y accesos" />
        <Card className={styles.aviso}>
          <p className={styles.avisoTexto}>
            Las membresías están pensadas para gimnasios y estudios.
          </p>
          <Link href="/configuracion" className={styles.link}>Cambiar el rubro del negocio</Link>
        </Card>
      </div>
    );
  }

  const activas = clientes.filter((c) => c.membresia?.estado === 'AL_DIA').length;
  const porVencer = clientes.filter((c) => c.membresia?.estado === 'POR_VENCER').length;
  const vencidas = clientes.filter((c) => c.membresia?.estado === 'VENCIDO').length;

  return (
    <div className={styles.page}>
      <PageHeader
        title="Membresías"
        subtitle={`${activas} activas · ${porVencer} por vencer · ${vencidas} vencidas`}
        action={
          <div className={styles.acciones}>
            <Button size="sm" onClick={() => setModal(true)}>Nueva membresía</Button>
            <Link href="/clientes" className={styles.volver}>
              <Icono nombre="chevronLeft" size={15} /> Clientes
            </Link>
          </div>
        }
      />

      {cuotas && (
        <Card className={styles.cuotasCard}>
          <div className={styles.cuotasHead}>
            <div>
              <h2 className={styles.cuotasTitulo}>Cuotas de {cuotas.periodo}</h2>
              <p className={styles.cuotasSub}>
                {cuotas.resumen.total} socios · {cuotas.resumen.cobradas} cobradas ·{' '}
                {cuotas.resumen.vencidas} vencidas · {cuotas.resumen.pendientes} pendientes
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={generarCuotas} disabled={generando}>
              {generando ? 'Generando...' : 'Generar cuotas del mes'}
            </Button>
          </div>
          <div className={styles.cuotasBarra} aria-hidden="true">
            <span style={{ width: `${cuotas.resumen.porcentajeCobrado}%` }} />
          </div>
          <p className={styles.cuotasPct}>{cuotas.resumen.porcentajeCobrado}% cobrado</p>
        </Card>
      )}

      <div className={styles.controles}>
        <div className={styles.busqueda}>
          <Input
            placeholder="Buscar socio..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        <div className={styles.filtros}>
          {FILTROS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`${styles.filtro} ${filtro === f.key ? styles.filtroActivo : ''}`}
              onClick={() => setFiltro(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className={styles.grid} aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} height="180px" radius="var(--r-lg)" />
          ))}
        </div>
      ) : filtrados.length === 0 ? (
        <EmptyState
          icono="dumbbell"
          titulo={busqueda ? 'Sin resultados' : 'Nada por acá'}
          detalle={
            busqueda
              ? `Ningún socio coincide con “${busqueda}”.`
              : 'No hay socios con ese criterio todavía.'
          }
        />
      ) : (
        <div className={styles.grid}>
          {filtrados.map((c) => (
            <MembresiaCard
              key={c.id}
              cliente={c}
              membresia={c.membresia}
              ultimoCheckIn={ultimoPorCliente.get(c.id)}
              onCheckIn={registrar}
              cargando={registrando === c.id}
            />
          ))}
        </div>
      )}

      <h2 className={styles.bloque}>Últimos ingresos</h2>
      <Card className={styles.ingresos}>
        {checkIns.length === 0 ? (
          <p className={styles.ingresosVacio}>Todavía no hay ingresos registrados.</p>
        ) : (
          <div className={styles.ingresosLista}>
            {checkIns.slice(0, 12).map((c) => (
              <div key={c.id} className={styles.ingresoRow}>
                <span className={styles.ingresoNombre}>{c.cliente?.nombre || 'Cliente'}</span>
                <span className={styles.ingresoFecha}>{fechaHora(c.fecha)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {modal && (
        <Modal title="Nueva membresía" onClose={() => setModal(false)}>
          <form className={styles.form} onSubmit={crearMembresia}>
            <label className={styles.campo}>
              <span>Socio</span>
              <select
                value={form.clienteId}
                onChange={(e) => setForm({ ...form, clienteId: e.target.value })}
                required
              >
                <option value="">Elegí un socio</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>{c.nombre}</option>
                ))}
              </select>
            </label>

            <label className={styles.campo}>
              <span>Plan</span>
              <select
                value={form.servicioId}
                onChange={(e) => setForm({ ...form, servicioId: e.target.value })}
                required
              >
                <option value="">Elegí un plan</option>
                {planes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} · {p.duracion} días · ${Number(p.precio).toLocaleString('es-AR')}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.campo}>
              <span>Inicio</span>
              <Input
                type="date"
                value={form.inicio}
                onChange={(e) => setForm({ ...form, inicio: e.target.value })}
              />
            </label>

            <label className={styles.check}>
              <input
                type="checkbox"
                checked={form.cobrar}
                onChange={(e) => setForm({ ...form, cobrar: e.target.checked })}
              />
              Cobrar ahora
            </label>

            {form.cobrar && (
              <label className={styles.campo}>
                <span>Método</span>
                <select
                  value={form.metodo}
                  onChange={(e) => setForm({ ...form, metodo: e.target.value })}
                >
                  <option value="EFECTIVO">Efectivo</option>
                  <option value="TRANSFERENCIA">Transferencia</option>
                  <option value="TARJETA">Tarjeta</option>
                  <option value="MERCADO_PAGO">Mercado Pago</option>
                </select>
              </label>
            )}

            <div className={styles.formAcciones}>
              <Button type="button" variant="ghost" onClick={() => setModal(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={guardando}>
                {guardando ? 'Guardando...' : 'Crear membresía'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
