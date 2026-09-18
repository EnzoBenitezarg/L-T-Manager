'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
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
  new Date(d).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function MembresiasPage() {
  const [rubro, setRubro] = useState(null);
  const [clientes, setClientes] = useState([]);
  const [checkIns, setCheckIns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState('TODAS');
  const [registrando, setRegistrando] = useState(null);

  const fetchTodo = useCallback(async () => {
    setLoading(true);
    try {
      const [resActivo, resClientes, resCheckins] = await Promise.all([
        fetch('/api/negocios/activo'),
        fetch('/api/clientes'),
        fetch('/api/checkin'),
      ]);
      const activo = resActivo.ok ? await resActivo.json() : null;
      const cli = resClientes.ok ? await resClientes.json() : [];
      const chk = resCheckins.ok ? await resCheckins.json() : [];
      setRubro(activo?.negocio?.rubro || null);
      setClientes(Array.isArray(cli) ? cli : []);
      setCheckIns(Array.isArray(chk) ? chk : []);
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
        action={<Link href="/clientes" className={styles.volver}><Icono nombre="chevronLeft" size={15} /> Clientes</Link>}
      />

      <div className={styles.controles}>
        <div className={styles.busqueda}>
          <Input
            placeholder="Buscar cliente..."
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
              ? `Ningún cliente coincide con “${busqueda}”.`
              : 'No hay clientes con ese criterio todavía.'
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
    </div>
  );
}
