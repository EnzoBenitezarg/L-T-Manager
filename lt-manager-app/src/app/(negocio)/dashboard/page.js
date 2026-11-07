'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import Card from '@/components/ui/Card';
import Icono from '@/components/ui/Icono';
import PageHeader from '@/components/ui/PageHeader';
import Pill from '@/components/ui/Pill';
import Skeleton from '@/components/ui/Skeleton';
import StatCard from '@/components/ui/StatCard';
import RangoSelector from '@/components/ui/RangoSelector';
import BannerTrial from '@/components/negocio/BannerTrial';
import { formatearMonto } from '@/lib/formato';
import { fechaCorta } from '@/lib/fecha';
import styles from './dashboard.module.css';

const Grafico = dynamic(() => import('@/components/ui/Grafico'), { ssr: false });

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState([]);
  const [horasVentana, setHorasVentana] = useState(24);
  const [marcando, setMarcando] = useState(null);
  const [avisosActivos, setAvisosActivos] = useState(false);
  const [permisoAvisos, setPermisoAvisos] = useState('default');
  const [rango, setRango] = useState({ tipo: 'preset', dias: 30 });
  const conteoAnterior = useRef(0);

  const statsRef = useRef(null);

  const cargarDashboard = useCallback(async (rangoSel) => {
    try {
      const rangoElegido = rangoSel || { tipo: 'preset', dias: 30 };
      const q = new URLSearchParams();
      if (rangoElegido.tipo === 'custom' && rangoElegido.desde && rangoElegido.hasta) {
        q.set('desde', rangoElegido.desde);
        q.set('hasta', rangoElegido.hasta);
      } else {
        q.set('dias', String(rangoElegido.dias));
      }
      const r = await fetch(`/api/dashboard?${q.toString()}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d?.error || 'Error al cargar el panel');
      const normalizado = {
        ...d,
        proximosTurnos: Array.isArray(d.proximosTurnos) ? d.proximosTurnos : [],
        deudores: Array.isArray(d.deudores) ? d.deudores : [],
        stockBajo: Array.isArray(d.stockBajo) ? d.stockBajo : [],
        top: Array.isArray(d.top) ? d.top : [],
        series30: Array.isArray(d.series30) ? d.series30 : [],
        presupuestosPendientes: Array.isArray(d.presupuestosPendientes) ? d.presupuestosPendientes : [],
        ventasHoy: d.ventasHoy || { cantidad: 0, total: 0 },
        ingresos: d.ingresos || {},
        gastosHoy: Number(d.gastosHoy) || 0,
        totalClientes: Number(d.totalClientes) || 0,
      };
      statsRef.current = normalizado;
      setStats(normalizado);
    } catch {
      if (!statsRef.current) {
        setStats({
          esRetail: false,
          proximosTurnos: [],
          deudores: [],
          stockBajo: [],
          top: [],
          series30: [],
          presupuestosPendientes: [],
          ventasHoy: { cantidad: 0, total: 0 },
          ingresos: {},
          gastosHoy: 0,
          totalClientes: 0,
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarDashboard(rango);
    const id = setInterval(() => cargarDashboard(rango), 30000);
    return () => clearInterval(id);
  }, [cargarDashboard, rango]);

  const fetchRecords = async () => {
    try {
      const r = await fetch('/api/recordatorios/pendientes');
      const d = await r.json();
      setRecords(Array.isArray(d) ? d : Array.isArray(d?.turnos) ? d.turnos : []);
      if (d?.horasAntes) setHorasVentana(d.horasAntes);
    } catch {}
  };

  useEffect(() => { fetchRecords(); }, []);

  // Avisos del navegador: mientras estén activos, refrescamos los recordatorios
  // cada 60s y avisamos si apareció alguno nuevo.
  const activarAvisos = async () => {
    if (!('Notification' in window)) return;
    const p = await Notification.requestPermission();
    setPermisoAvisos(p);
    if (p !== 'granted') return;
    setAvisosActivos(true);
    if (typeof Notification !== 'undefined' && records.length > 0) {
      conteoAnterior.current = records.length;
      new Notification('B&T Manager', { body: `${records.length} cliente(s) tienen turno pronto para recordar.` });
    }
  };

  useEffect(() => {
    if (!avisosActivos || !('Notification' in window)) return;
    const id = setInterval(async () => {
      try {
        const r = await fetch('/api/recordatorios/pendientes');
        const d = await r.json();
        const lista = Array.isArray(d) ? d : Array.isArray(d?.turnos) ? d.turnos : [];
        if (lista.length > conteoAnterior.current && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          const nuevos = lista.length - conteoAnterior.current;
          new Notification('B&T Manager', {
            body: `Tenés ${nuevos} recordatorio(s) nuevo(s) por enviar.`,
          });
        }
        conteoAnterior.current = lista.length;
        setRecords(lista);
        if (d?.horasAntes) setHorasVentana(d.horasAntes);
      } catch {}
    }, 60000);
    return () => clearInterval(id);
  }, [avisosActivos]);

  const marcarEnviado = async (id) => {
    setMarcando(id);
    await fetch(`/api/turnos/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recordatorioEnviado: true }),
    });
    setMarcando(null);
    await fetchRecords();
  };

  // Abre WhatsApp con el mensaje. El recordatorio se marca como enviado
  // cuando el usuario vuelve a la pestaña de la app (no a ciegas).
  const pendienteConfirmar = useRef(null);

  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState !== 'visible' && !document.hasFocus()) return;
      if (pendienteConfirmar.current) {
        marcarEnviado(pendienteConfirmar.current);
        pendienteConfirmar.current = null;
      }
    };
    window.addEventListener('focus', alVolver);
    window.addEventListener('visibilitychange', alVolver);
    return () => {
      window.removeEventListener('focus', alVolver);
      window.removeEventListener('visibilitychange', alVolver);
    };
  }, []);

  const enviarRecordatorio = (t) => {
    const texto = `Hola ${t.cliente?.nombre}! Recordale que tenés ${t.servicio?.nombre} el ${new Date(t.fecha).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })} a las ${new Date(t.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}hs${t.tokenConfirmacion ? ` por si querés confirmar tu lugar: ${window.location.origin}/confirmar/${t.tokenConfirmacion}` : ''}.`;
    window.open(`https://wa.me/${t.cliente.telefono.replace(/[^\d]/g, '')}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
    pendienteConfirmar.current = t.id;
  };

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Buenos días';
    if (h < 19) return 'Buenas tardes';
    return 'Buenas noches';
  })();

  const ing = stats?.ingresos || {};
  const vsActual = ing.vsMesAnterior;

  const tendenciaMes = (() => {
    if (typeof vsActual !== 'number') return null;
    if (vsActual > 0) return { dir: 'up', texto: `${Math.abs(vsActual)}%` };
    if (vsActual < 0) return { dir: 'down', texto: `${Math.abs(vsActual)}%` };
    return { dir: 'flat', texto: '0%' };
  })();

  // Tendencia del gráfico según el rango elegido vs período anterior de igual largo
  const chartVs = ing.vsRangoAnterior;
  let badgeText = null;
  let badgeDir = null;
  let changeTone = 'changeFlat';
  if (typeof chartVs === 'number') {
    if (chartVs > 0) { badgeText = `${chartVs}%`; badgeDir = 'up'; changeTone = 'changeUp'; }
    else if (chartVs < 0) { badgeText = `${Math.abs(chartVs)}%`; badgeDir = 'down'; changeTone = 'changeDown'; }
    else { badgeText = '0%'; badgeDir = 'flat'; }
  }

  const tendenciaTono = badgeDir === 'up' ? 'statUp' : badgeDir === 'down' ? 'statDown' : 'statNeutral';

  const etiquetaRango = (() => {
    if (rango.tipo === 'custom') {
      return stats?.rango
        ? `${fechaCorta(stats.rango.desde)} → ${fechaCorta(stats.rango.hasta)}`
        : `${fechaCorta(rango.desde)} → ${fechaCorta(rango.hasta)}`;
    }
    return `últimos ${rango.dias} días`;
  })();

  return (
    <div className={styles.page}>
      <PageHeader
        title={greeting}
        subtitle={new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
      />

      <BannerTrial />

      {loading ? (
        <>
          <div className={styles.loadingGrid}>
            {[...Array(4)].map((_, i) => <Skeleton key={i} height="78px" radius="var(--r-lg)" />)}
          </div>
          <Skeleton height="260px" radius="var(--r-xl)" />
        </>
      ) : (
        <>
          {/* Aviso de reservas online nuevas */}
          {(stats.nuevasReservas?.length || 0) > 0 && (
            <div className={styles.avisoReservas}>
              <span className={styles.avisoIcon}><Icono nombre="bell" size={18} /></span>
              <div>
                <div className={styles.avisoTitulo}><b>{stats.nuevasReservas.length} reserva{stats.nuevasReservas.length > 1 ? 's online nuevas' : ' online nueva'}</b> esperando confirmación</div>
                <div className={styles.avisoDetalle}>
                  {stats.nuevasReservas.slice(0, 3).map((t) => (
                    <span key={t.id}>
                      {t.cliente?.nombre} · {new Date(t.fecha).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  ))}
                  {stats.nuevasReservas.length > 3 && <span>y {stats.nuevasReservas.length - 3} más...</span>}
                </div>
              </div>
              <Link href="/turnos" className={styles.avisoLink}>Revisar</Link>
            </div>
          )}

          {/* KPIs adaptados al rubro */}
          <div className={styles.statsGrid}>
            <Link href="/panorama" className={styles.statLink}>
              <StatCard
                icono="cash"
                label="Ingresos del mes"
                valor={formatearMonto(ing.mes)}
                tendencia={tendenciaMes}
              />
            </Link>
            <Link href="/clientes" className={styles.statLink}>
              <StatCard icono="users" label="Clientes" valor={stats.totalClientes} />
            </Link>
            {stats.esRetail ? (
              <>
                <Link href="/ventas" className={styles.statLink}>
                  <StatCard icono="package" label="Ventas hoy" valor={formatearMonto(stats.ventasHoy?.total)} />
                </Link>
                <Link href="/productos" className={styles.statLink}>
                  <StatCard icono="alert" label="Stock bajo" valor={stats.stockBajo?.length || 0} />
                </Link>
              </>
            ) : (
              <>
                <Link href="/turnos" className={styles.statLink}>
                  <StatCard icono="calendar" label="Turnos hoy" valor={stats.turnosHoy} />
                </Link>
                <Link href="/turnos" className={styles.statLink}>
                  <StatCard icono="clock" label="Pendientes" valor={stats.turnosPendientes} />
                </Link>
              </>
            )}
          </div>

          <div className={styles.columnas}>
            {/* Lo del día primero (en desktop va a la columna derecha) */}
            <div className={styles.colDer}>
            {/* Alertas */}
            {(stats.presupuestosPendientes?.length || 0) > 0 && (
              <div className={`${styles.section} ${styles.secAlertas}`}>
                <h2 className={styles.sectionTitle}><Icono nombre="alert" size={16} /> Alertas</h2>
                <div className={styles.deudoresList}>
                  {stats.presupuestosPendientes.map((p) => (
                    <div key={`presup-${p.id}`} className={styles.listItem}>
                      <div className={styles.listInfo}>
                        <span className={styles.listCliente}>Presupuesto Nº{p.numero}</span>
                        <span className={styles.listServicio}>
                          de {p.cliente?.nombre} hace {Math.max(1, Math.round((new Date() - new Date(p.creadoEn).getTime()) / 86400000))}d
                        </span>
                      </div>
                      <Link href="/presupuestos" className={styles.listLink}>Ver</Link>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Caja de hoy (retail) */}
            {stats.esRetail && (
              <div className={styles.section}>
                <h2 className={styles.sectionTitle}>Caja de hoy</h2>
                <div className={styles.deudoresList}>
                  <div className={styles.listItem}>
                    <span className={styles.listCliente}>Ventas del día</span>
                    <span className={styles.listServicio}>{formatearMonto(stats.ventasHoy?.total)}</span>
                  </div>
                  <div className={styles.listItem}>
                    <span className={styles.listCliente}>Gastos del día</span>
                    <span className={styles.listServicio}>{formatearMonto(stats.gastosHoy)}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Próximos turnos */}
            {!stats.esRetail && (
              <div className={styles.section}>
                <h2 className={styles.sectionTitle}>Próximos turnos</h2>
                {stats.proximosTurnos.length === 0 ? (
                  <Card className={styles.emptyCard}>
                    <p className={styles.emptyText}>No hay turnos pendientes próximos.</p>
                    <Link href="/turnos" className={styles.emptyLink}>Agendar turno</Link>
                  </Card>
                ) : (
                  <div className={styles.turnosList}>
                    {stats.proximosTurnos.map((t) => (
                      <div key={t.id} className={styles.listItem}>
                        <div className={styles.listHora}>
                          {new Date(t.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                        <div className={styles.listInfo}>
                          <span className={styles.listCliente}>{t.cliente?.nombre}</span>
                          <span className={styles.listServicio}>{t.servicio?.nombre}</span>
                        </div>
                        <Link href="/turnos" className={styles.listLink}>Ver agenda</Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Recordatorios dentro de la ventana configurada */}
            <div className={styles.section}>
              <div className={styles.sectionHead}>
                <h2 className={styles.sectionTitle}><Icono nombre="bell" size={16} /> Recordatorios próximas {horasVentana}h ({records.length})</h2>
                {!avisosActivos && 'Notification' in window && (
                  <button
                    className={styles.avisosBtn}
                    onClick={activarAvisos}
                    disabled={permisoAvisos === 'denied'}
                    title={permisoAvisos === 'denied' ? 'El navegador tiene las notificaciones bloqueadas' : 'Avisarte cuando aparezca un turno para recordar'}
                  >
                    <Icono nombre="bell" size={15} /> Activar avisos
                  </button>
                )}
                {avisosActivos && <span className={styles.avisosOn}>Avisos activos</span>}
              </div>
              {records.length === 0 ? (
                <Card className={styles.emptyCard}>
                  <p className={styles.emptyText}>No hay turnos por recordar. ¡Quedás al día!</p>
                </Card>
              ) : (
                <div className={styles.turnosList}>
                  {records.map((t) => (
                    <div key={t.id} className={styles.listItem}>
                      <div className={styles.listInfo}>
                        <span className={styles.listCliente}>{t.cliente?.nombre}</span>
                        <span className={styles.listServicio}>
                          {t.servicio?.nombre} · {new Date(t.fecha).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                          {t.confirmado ? ' · Confirmado' : ''}
                        </span>
                      </div>
                      <div className={styles.recBtns}>
                        {t.cliente?.telefono && (
                          <button
                            className={styles.recEnviar}
                            onClick={() => enviarRecordatorio(t)}
                            disabled={marcando === t.id}
                          ><Icono nombre="whatsapp" size={16} />Enviar</button>
                        )}
                        <button
                          className={styles.recMarcar}
                          onClick={() => marcarEnviado(t.id)}
                          disabled={marcando === t.id}
                          title="Marcar recordatorio enviado"
                        ><Icono nombre="check" size={16} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Deudores */}
            {stats.deudores?.length > 0 && (
              <div className={styles.section}>
                <h2 className={styles.sectionTitle}>Deudores ({stats.deudores.length})</h2>
                <div className={styles.deudoresList}>
                  {stats.deudores.map((t) => (
                    <div key={t.id} className={styles.listItem}>
                      <div className={styles.listInfo}>
                        <span className={styles.listCliente}>{t.cliente?.nombre}</span>
                        <span className={styles.listServicio}>{t.servicio?.nombre}</span>
                      </div>
                      <Link href="/cobros" className={styles.listLink}>Cobrar</Link>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Stock bajo */}
            {stats.stockBajo?.length > 0 && (
              <div className={styles.section}>
                <h2 className={styles.sectionTitle}>Productos con stock bajo ({stats.stockBajo.length})</h2>
                <div className={styles.deudoresList}>
                  {stats.stockBajo.map((p) => (
                    <div key={p.id} className={styles.listItem}>
                      <div className={styles.listInfo}>
                        <span className={styles.listCliente}>{p.nombre}</span>
                        <span className={styles.listServicio}>Stock: {p.stock} / mín {p.stockMinimo}</span>
                      </div>
                      <Link href="/productos" className={styles.listLink}>Reponer</Link>
                    </div>
                  ))}
                </div>
              </div>
            )}
            </div>
            {/* Análisis (en desktop va a la columna izquierda) */}
            <div className={styles.colIzq}>
            {/* Gráfico de ingresos últimos 30 días */}
            <Card className={styles.mainCard}>
              <div className={styles.chartHeader}>
                <div className={styles.chartTitleGroup}>
                  <h2 className={styles.sectionTitle}>Ingresos {etiquetaRango}</h2>
                  <p className={styles.chartSub}>
                    {formatearMonto(ing.ultimos30)} en total
                    {Number(ing.rangoAnterior) > 0 && ` · ${formatearMonto(ing.rangoAnterior)} en el período anterior`}
                  </p>
                </div>
              <div className={styles.chartStat}>
                <span className={`${styles.chartStatValue} ${styles[tendenciaTono]}`}>
                  {(() => {
                    const diff = (ing.ultimos30 || 0) - (ing.rangoAnterior || 0);
                    if (!ing.tieneRangoAnterior) return formatearMonto(ing.ultimos30);
                    return `${diff >= 0 ? '+' : '-'}${formatearMonto(Math.abs(diff))} vs período anterior`;
                  })()}
                </span>
                <span className={`${styles.chartStatChange} ${styles[changeTone]}`}>
                  {ing.tieneRangoAnterior ? (
                    <>
                      {badgeDir === 'up' && <Icono nombre="trendingUp" size={12} />}
                      {badgeDir === 'down' && <Icono nombre="trendingDown" size={12} />}
                      {badgeText || '0%'}
                    </>
                  ) : 'Sin datos anteriores'}
                </span>
              </div>
              </div>

              <div className={styles.chartRangoRow}>
                <RangoSelector value={rango} onChange={setRango} />
              </div>

              <Grafico type="area" data={stats.series30} height={220} formatearValor={formatearMonto} />

              <div className={styles.chartMiniRow}>
                <div className={styles.chartMini}>
                  <span className={styles.chartMiniValue}>{formatearMonto(ing.hoy)}</span>
                  <span className={styles.chartMiniLabel}>Hoy</span>
                </div>
                <div className={styles.chartMini}>
                  <span className={styles.chartMiniValue}>{formatearMonto(ing.promedioDiario)}</span>
                  <span className={styles.chartMiniLabel}>Promedio diario</span>
                </div>
                <div className={styles.chartMini}>
                  <span className={styles.chartMiniValue}>{formatearMonto(ing.mejorDia)}</span>
                  <span className={styles.chartMiniLabel}>Mejor día</span>
                </div>
              </div>
            </Card>

            {/* Ranking por rubro */}
            {stats.top?.length > 0 && (
              <div className={styles.section}>
                <h2 className={styles.sectionTitle}>
                  <Icono nombre={stats.esRetail ? 'package' : 'crown'} size={16} />
                  {stats.esRetail ? 'Productos más vendidos' : 'Servicios más vendidos'}
                </h2>
                <div className={styles.topList}>
                  {stats.top.map((t, i) => (
                    <div key={t.id ?? t.nombre} className={styles.topItem}>
                      <span className={`${styles.topRank} ${i === 0 ? styles.topRankFirst : ''}`}>{i + 1}</span>
                      <div className={styles.topInfo}>
                        <span className={styles.topName}>{t.nombre}</span>
                        <span className={styles.topCount}>{t.cantidad} {stats.esRetail ? 'vendidos' : 'cobros'}</span>
                      </div>
                      <span className={styles.topTotal}>{formatearMonto(t.total)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Membresías (gimnasio) */}
            {stats.membresia && (
              <div className={styles.memStatsGrid}>
                <div className={`${styles.memStat} ${styles.memOk}`}>
                  <span className={styles.memValue}>{stats.membresia.activos}</span>
                  <Pill tone="green">Socios al día</Pill>
                </div>
                <div className={`${styles.memStat} ${styles.memWarn}`}>
                  <span className={styles.memValue}>{stats.membresia.porVencer}</span>
                  <Pill tone="yellow">Por vencer</Pill>
                </div>
                <div className={`${styles.memStat} ${styles.memBad}`}>
                  <span className={styles.memValue}>{stats.membresia.vencidos}</span>
                  <Pill tone="red">Vencidos</Pill>
                </div>
                <div className={styles.memStat}>
                  <span className={styles.memValue}>{stats.totalClientes}</span>
                  <Pill>Total clientes</Pill>
                </div>
              </div>
            )}
              {stats.membresia && (
                <div className={styles.memExtra}>
                  <Link href="/clientes/membresias" className={styles.memVerTodas}>
                    Ver todas las membresías
                  </Link>
                  {stats.membresia.porVencerLista?.length > 0 && (
                    <Card className={styles.memAlert}>
                      <div className={styles.memAlertHead}>
                        <span className={styles.memAlertTitle}>Vencen esta semana</span>
                      </div>
                      <div className={styles.memAlertLista}>
                        {stats.membresia.porVencerLista.slice(0, 6).map((m) => (
                          <div key={m.clienteId} className={styles.memAlertRow}>
                            <span className={styles.memAlertNombre}>{m.nombre}</span>
                            <span className={styles.memAlertMeta}>{m.servicio}</span>
                            <span className={styles.memAlertDias}>
                              {m.dias === 0 ? 'vence hoy' : `${m.dias} día${m.dias !== 1 ? 's' : ''}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </Card>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Onboarding */}
          {stats.totalClientes === 0 && (
            <Card className={styles.onboardingCard}>
              <div className={styles.onboardingIcon}><Icono nombre="zap" size={30} /></div>
              <h3 className={styles.onboardingTitle}>¡Empezá en 3 pasos!</h3>
              <div className={styles.onboardingSteps}>
                <Link href={stats.esRetail ? '/productos' : '/servicios'} className={styles.step}>
                  <span className={styles.stepNum}>1</span>
                  <div>
                    <div className={styles.stepTitle}>{stats.esRetail ? 'Cargá tus productos' : 'Configurá tus servicios'}</div>
                    <div className={styles.stepDesc}>Agregá lo que ofrecés con sus precios</div>
                  </div>
                </Link>
                <Link href="/clientes" className={styles.step}>
                  <span className={styles.stepNum}>2</span>
                  <div>
                    <div className={styles.stepTitle}>Cargá tus clientes</div>
                    <div className={styles.stepDesc}>Agregá los clientes que ya tenés</div>
                  </div>
                </Link>
                <Link href={stats.esRetail ? '/ventas' : '/turnos'} className={styles.step}>
                  <span className={styles.stepNum}>3</span>
                  <div>
                    <div className={styles.stepTitle}>{stats.esRetail ? 'Registrá una venta' : 'Agendá un turno'}</div>
                    <div className={styles.stepDesc}>{stats.esRetail ? 'Cobrá tu primera venta' : 'Creá tu primer turno'}</div>
                  </div>
                </Link>
              </div>
            </Card>
          )}

          {/* Funciones inteligentes (IA + automatizaciones) */}
          <Card className={styles.onboardingCard}>
            <div className={styles.onboardingIcon}><Icono nombre="sparkles" size={30} /></div>
            <h3 className={styles.onboardingTitle}>Funciones inteligentes</h3>
            <div className={styles.onboardingSteps}>
              <Link href="/turnos" className={styles.step}>
                <span className={styles.stepNum}>1</span>
                <div>
                  <div className={styles.stepTitle}>Agendá desde WhatsApp</div>
                  <div className={styles.stepDesc}>Pegá el mensaje del cliente y la IA arma el turno</div>
                </div>
              </Link>
              <Link href="/mensajes" className={styles.step}>
                <span className={styles.stepNum}>2</span>
                <div>
                  <div className={styles.stepTitle}>Mensajes automáticos</div>
                  <div className={styles.stepDesc}>Recordatorios, cumpleaños y parte diario listos para enviar</div>
                </div>
              </Link>
              <Link href="/presupuestos" className={styles.step}>
                <span className={styles.stepNum}>3</span>
                <div>
                  <div className={styles.stepTitle}>Presupuestos con IA</div>
                  <div className={styles.stepDesc}>Describí lo que querés cotizar y la IA arma los ítems</div>
                </div>
              </Link>
              <Link href="/ia" className={styles.step}>
                <span className={styles.stepNum}>4</span>
                <div>
                  <div className={styles.stepTitle}>Asistente IA</div>
                  <div className={styles.stepDesc}>Consultá tus datos del negocio con lenguaje natural</div>
                </div>
              </Link>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
