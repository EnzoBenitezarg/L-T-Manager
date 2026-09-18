'use client';

import { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import HeatmapChart from '@/components/ui/HeatmapChart';
import styles from './panorama.module.css';

const Grafico = dynamic(() => import('@/components/ui/Grafico'), { ssr: false });

const formatearPlata = (v) => `$${Number(v || 0).toLocaleString('es-AR')}`;
const fechaCorta = (fecha) =>
  new Date(fecha + 'T12:00:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
const fechaRango = (desde, hasta) =>
  `${new Date(desde).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })} → ${new Date(hasta).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}`;

export default function PanoramaPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comisiones, setComisiones] = useState(null);
  const [cerrando, setCerrando] = useState(null);
  const [avisoCom, setAvisoCom] = useState('');
  const [agenda, setAgenda] = useState(null);
  const [exportando, setExportando] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/panorama');
      const json = await res.json();
      if (res.ok) setData(json);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchComisiones = useCallback(async () => {
    try {
      const res = await fetch('/api/comisiones');
      const json = await res.json();
      if (res.ok) setComisiones(json);
    } catch {
      // sin datos de comisiones en pantalla
    }
  }, []);

  const fetchAgenda = useCallback(async () => {
    try {
      const res = await fetch('/api/reportes/agenda?dias=30');
      const json = await res.json();
      if (res.ok) setAgenda(json);
    } catch {
      // sin datos de agenda en pantalla
    }
  }, []);

  useEffect(() => { fetchData(); fetchComisiones(); fetchAgenda(); }, [fetchData, fetchComisiones, fetchAgenda]);

  const exportarPDF = async () => {
    if (!data) return;
    setExportando(true);
    try {
      const { generateReportePDF, datosNegocio } = await import('@/lib/pdf');
      const negocio = await datosNegocio();
      const hasta = new Date();
      const desde = new Date();
      desde.setDate(desde.getDate() - 29);
      const etiqueta = `${desde.toLocaleDateString('es-AR')} — ${hasta.toLocaleDateString('es-AR')}`;
      const iso = (d) => d.toISOString().slice(0, 10);
      generateReportePDF(
        { ...data, agenda },
        { etiqueta, archivo: `${iso(desde)}_${iso(hasta)}` },
        negocio
      );
    } finally {
      setExportando(false);
    }
  };

  const cerrarComision = async (m) => {
    setCerrando(m.id);
    setAvisoCom('');
    try {
      const res = await fetch('/api/comisiones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ miembroId: m.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAvisoCom(json.error || 'No se pudo cerrar el período');
      } else {
        setAvisoCom(`Período de ${m.nombre} cerrado por ${formatearPlata(m.comision)}`);
        await fetchComisiones();
      }
    } catch {
      setAvisoCom('Error de conexión');
    } finally {
      setCerrando(null);
    }
  };

  const stats = data?.stats;
  const metodos = data?.metodos || [];
  const totalMetodos = metodos.reduce((a, b) => a + (Number(b.value) || 0), 0);
  const clientesTotales = (data?.clientesNuevos || []).reduce((a, b) => a + (Number(b.value) || 0), 0);
  const turnosTotales = (data?.turnosSemana || []).reduce((a, b) => a + (Number(b.value) || 0), 0);

  let mejorDia = null;
  if (data) {
    mejorDia = data.series30.reduce((a, b) => (b.value > (a?.value || 0) ? b : a), null);
  }

  const vacio = (mensaje) => (
    <div className={styles.empty} style={{ padding: '2.5rem 0' }}>{mensaje}</div>
  );

  return (
    <div className={styles.page}>
      <PageHeader
        title="Panorama"
        subtitle="Toda la foto del negocio en los últimos 30 días"
        action={
          <Button variant="secondary" size="sm" type="button" disabled={exportando || !data} onClick={exportarPDF}>
            {exportando ? 'Generando...' : 'Exportar PDF'}
          </Button>
        }
      />

      {loading ? (
        <div className={styles.empty} style={{ padding: '3rem 0' }}>Cargando...</div>
      ) : !data ? (
        <div className={styles.empty} style={{ padding: '3rem 0' }}>No se pudieron cargar los datos.</div>
      ) : (
        <>
          <div className={styles.chips}>
            <Card className={styles.chip}>
              <span className={styles.chipLabel}>Ingresos 30 días</span>
              <span className={styles.chipValue}>{formatearPlata(stats.total)}</span>
            </Card>
            <Card className={styles.chip}>
              <span className={styles.chipLabel}>Promedio diario</span>
              <span className={styles.chipValue}>{formatearPlata(Math.round(stats.promedio))}</span>
            </Card>
            <Card className={styles.chip}>
              <span className={styles.chipLabel}>Días con ventas</span>
              <span className={styles.chipValue}>{stats.conVentas} de 30</span>
            </Card>
            <Card className={styles.chip}>
              <span className={styles.chipLabel}>Mejor día</span>
              <span className={styles.chipValue}>
                {mejorDia?.value ? `${fechaCorta(mejorDia.label)} · ${formatearPlata(mejorDia.value)}` : '—'}
              </span>
            </Card>
          </div>

          <h2 className={styles.bloque}>Plata</h2>
          <div className={styles.chartsGrid}>
            <Card className={styles.chartCard}>
              <div className={styles.chartTitle}>Ingresos diarios</div>
              {stats.total === 0 ? vacio('Todavía no hay ventas registradas.') : (
                <Grafico type="area" data={data.series30} height={220} formatearValor={formatearPlata} />
              )}
            </Card>
            <Card className={styles.chartCard}>
              <div className={styles.chartTitle}>Por método de pago</div>
              {metodos.length === 0 ? vacio('Todavía no hay ventas registradas.') : (
                <Grafico
                  type="donut"
                  data={metodos}
                  height={210}
                  formatearValor={formatearPlata}
                  centro={{ valor: formatearPlata(totalMetodos), etiqueta: 'Total' }}
                />
              )}
            </Card>
          </div>

          <h2 className={styles.bloque}>Negocio</h2>
          <div className={styles.chartsGrid}>
            <Card className={styles.chartCard}>
              <div className={styles.chartTitle}>Servicios más cobrados</div>
              {data.topServicios.length === 0 ? vacio('Todavía no hay cobros de servicios.') : (
                <Grafico
                  type="donut"
                  data={data.topServicios.map((s) => ({ label: s.nombre, value: s.total, meta: [`${s.cantidad} cobro${s.cantidad !== 1 ? 's' : ''}`] }))}
                  height={210}
                  formatearValor={formatearPlata}
                  centro={{ valor: formatearPlata(data.topServicios[0].total), etiqueta: 'Líder' }}
                />
              )}
            </Card>
            <Card className={styles.chartCard}>
              <div className={styles.chartTitle}>Comisiones por profesional</div>
              {data.comisiones.length === 0 ? vacio('Todavía no hay comisiones de profesionales.') : (
                <Grafico
                  type="bar"
                  horizontal
                  data={data.comisiones.map((c) => ({
                    label: c.nombre,
                    value: c.comision,
                    meta: [
                      `${c.cantidad} cobro${c.cantidad !== 1 ? 's' : ''}`,
                      `Base ${formatearPlata(c.base)}`,
                      `Propinas ${formatearPlata(c.propina)}`,
                    ],
                  }))}
                  height={Math.max(160, data.comisiones.length * 30)}
                  formatearValor={formatearPlata}
                />
              )}
            </Card>
            <Card className={styles.chartCard}>
              <div className={styles.chartTitle}>Productos más vendidos</div>
              {data.topProductos.length === 0 ? vacio('Todavía no hay ventas de productos.') : (
                <Grafico
                  type="bar"
                  horizontal
                  data={data.topProductos.map((p) => ({
                    label: p.nombre,
                    value: p.total,
                    meta: [`${p.cantidad} unidad${p.cantidad !== 1 ? 'es' : ''}`],
                  }))}
                  height={Math.max(160, data.topProductos.length * 30)}
                  formatearValor={formatearPlata}
                />
              )}
            </Card>
          </div>

          <h2 className={styles.bloque}>Comisiones</h2>
          <Card className={styles.chartCard}>
            {!comisiones || comisiones.pendientes.length === 0 ? (
              vacio('No hay comisiones pendientes de cierre.')
            ) : (
              <div className={styles.comisiones}>
                {comisiones.pendientes.map((m) => (
                  <div key={m.id} className={styles.comisionRow}>
                    <div className={styles.comisionInfo}>
                      <span className={styles.comisionNombre}>{m.nombre}</span>
                      <span className={styles.comisionMeta}>
                        {m.cantidad} cobro{m.cantidad !== 1 ? 's' : ''} · Base {formatearPlata(m.base)} · Propinas {formatearPlata(m.propina)}
                        {m.porcentaje ? ` · ${m.porcentaje}%` : ''}
                      </span>
                    </div>
                    <span className={styles.comisionMonto}>{formatearPlata(m.comision)}</span>
                    <Button
                      type="button"
                      size="sm"
                      disabled={cerrando === m.id}
                      onClick={() => cerrarComision(m)}
                    >
                      {cerrando === m.id ? 'Cerrando...' : 'Marcar como pagada'}
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {comisiones?.historial?.length > 0 && (
              <div className={styles.historial}>
                <div className={styles.historialTitle}>Historial de cierres</div>
                {comisiones.historial.map((c) => (
                  <div key={c.id} className={styles.historialRow}>
                    <span className={styles.historialMiembro}>{c.miembro}</span>
                    <span className={styles.historialFecha}>{fechaRango(c.desde, c.hasta)}</span>
                    <span className={styles.historialMonto}>{formatearPlata(c.total)}</span>
                  </div>
                ))}
              </div>
            )}
            {avisoCom && <div className={styles.avisoCom}>{avisoCom}</div>}
          </Card>

          <h2 className={styles.bloque}>Clientes y agenda</h2>
          <div className={styles.chartsGrid}>
            <Card className={styles.chartCard}>
              <div className={styles.chartTitle}>Clientes nuevos por día</div>
              {clientesTotales === 0 ? vacio('Sin clientes nuevos en los últimos 30 días.') : (
                <Grafico type="bar" data={data.clientesNuevos} height={210} />
              )}
            </Card>
            <Card className={styles.chartCard}>
              <div className={styles.chartTitle}>Turnos por día de la semana</div>
              {turnosTotales === 0 ? vacio('Todavía no hay turnos completados.') : (
                <Grafico type="bar" data={data.turnosSemana} height={210} />
              )}
            </Card>
          </div>

          <h2 className={styles.bloque}>Agenda</h2>
          <div className={styles.chartsGrid}>
            <Card className={styles.chartCard}>
              <div className={styles.chartTitle}>Ocupación diaria</div>
              {!agenda ? vacio('Cargando...') : agenda.ocupacion.every((d) => d.completados === 0) ? (
                vacio('Todavía no hay turnos completados en el período.')
              ) : (
                <Grafico
                  type="bar"
                  data={agenda.ocupacion.map((d) => ({
                    label: d.label,
                    value: d.value,
                    meta: [`${d.completados} de ${d.slots} slots`],
                  }))}
                  height={210}
                  formatearValor={(v) => `${v}%`}
                />
              )}
            </Card>

            <Card className={styles.chartCard}>
              <div className={styles.chartTitle}>Horarios más demandados</div>
              {!agenda ? vacio('Cargando...') : <HeatmapChart {...agenda.heatmap} />}
            </Card>

            <Card className={styles.chartCard}>
              <div className={styles.chartTitle}>No-show</div>
              {!agenda ? vacio('Cargando...') : agenda.noShow.total === 0 ? (
                vacio('Sin turnos en el período.')
              ) : (
                <>
                  <div className={styles.metricGrande}>
                    <span className={styles.metricValor}>{agenda.noShow.global}%</span>
                    <span className={styles.metricLabel}>
                      {agenda.noShow.noShow} de {agenda.noShow.total} turnos
                    </span>
                  </div>
                  <div className={styles.listaMetricas}>
                    {agenda.noShow.porProfesional.filter((p) => p.noShow > 0).map((p) => (
                      <div key={p.id} className={styles.metricRow}>
                        <span className={styles.metricRowNombre}>{p.nombre}</span>
                        <span className={styles.metricRowMeta}>{p.noShow}/{p.total}</span>
                        <span className={styles.metricRowValor}>{p.tasa}%</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </Card>

            <Card className={styles.chartCard}>
              <div className={styles.chartTitle}>Mejores clientes</div>
              {!agenda ? vacio('Cargando...') : agenda.clv.length === 0 ? (
                vacio('Todavía no hay datos de clientes.')
              ) : (
                <div className={styles.listaMetricas}>
                  {agenda.clv.map((c, i) => (
                    <div key={c.id} className={styles.metricRow}>
                      <span className={styles.metricPuesto}>{i + 1}</span>
                      <span className={styles.metricRowNombre}>{c.nombre}</span>
                      <span className={styles.metricRowMeta}>
                        {c.visitas} visita{c.visitas !== 1 ? 's' : ''}
                      </span>
                      <span className={styles.metricRowValor}>{formatearPlata(c.gasto)}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}