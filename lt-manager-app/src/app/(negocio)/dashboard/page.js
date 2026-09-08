'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Card from '@/components/ui/Card';
import BarChart from '@/components/ui/BarChart';
import Icono from '@/components/ui/Icono';
import Pill from '@/components/ui/Pill';
import StatCard from '@/components/ui/StatCard';
import { formatearMonto } from '@/lib/formato';
import styles from './dashboard.module.css';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState([]);
  const [marcando, setMarcando] = useState(null);

  useEffect(() => {
    fetch('/api/dashboard')
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d?.error || 'Error al cargar el panel');
        setStats({
          ...d,
          proximosTurnos: Array.isArray(d.proximosTurnos) ? d.proximosTurnos : [],
          deudores: Array.isArray(d.deudores) ? d.deudores : [],
          stockBajo: Array.isArray(d.stockBajo) ? d.stockBajo : [],
          top: Array.isArray(d.top) ? d.top : [],
          series30: Array.isArray(d.series30) ? d.series30 : [],
          promosPorVencer: Array.isArray(d.promosPorVencer) ? d.promosPorVencer : [],
          promosVencidas: Array.isArray(d.promosVencidas) ? d.promosVencidas : [],
          presupuestosPendientes: Array.isArray(d.presupuestosPendientes) ? d.presupuestosPendientes : [],
          ventasHoy: d.ventasHoy || { cantidad: 0, total: 0 },
          ingresos: d.ingresos || {},
          gastosHoy: Number(d.gastosHoy) || 0,
          totalClientes: Number(d.totalClientes) || 0,
        });
        setLoading(false);
      })
      .catch(() => {
        setStats({
          esRetail: false,
          proximosTurnos: [],
          deudores: [],
          stockBajo: [],
          top: [],
          series30: [],
          promosPorVencer: [],
          promosVencidas: [],
          presupuestosPendientes: [],
          ventasHoy: { cantidad: 0, total: 0 },
          ingresos: {},
          gastosHoy: 0,
          totalClientes: 0,
        });
        setLoading(false);
      });
  }, []);

  const fetchRecords = async () => {
    try {
      const r = await fetch('/api/recordatorios/pendientes');
      const d = await r.json();
      setRecords(Array.isArray(d) ? d : []);
    } catch {}
  };

  useEffect(() => { fetchRecords(); }, []);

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

  let badgeText = null;
  let changeTone = 'changeFlat';
  if (typeof vsActual === 'number') {
    if (vsActual > 0) { badgeText = `▲ ${vsActual}%`; changeTone = 'changeUp'; }
    else if (vsActual < 0) { badgeText = `▼ ${Math.abs(vsActual)}%`; changeTone = 'changeDown'; }
    else { badgeText = '0%'; }
  }

  return (
    <div className={styles.page}>
      <div className={styles.hero}>
        <h1 className={styles.heroTitle}>{greeting} 👋</h1>
        <p className={styles.heroSub}>
          {new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </div>

      {loading ? (
        <>
          <div className={styles.loadingGrid}>
            {[...Array(4)].map((_, i) => <div key={i} className={styles.skeleton} />)}
          </div>
          <div className={styles.skeleton} style={{ height: 260 }} />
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
              <Link href="/turnos" className={styles.avisoLink}>Revisar →</Link>
            </div>
          )}

          {/* KPIs adaptados al rubro */}
          <div className={styles.statsGrid}>
            <Link href="/reportes" className={styles.statLink}>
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

          {/* Columna izquierda */}
          <div className={styles.colIzq}>
          {/* Gráfico de ingresos últimos 30 días */}
          <Card className={styles.mainCard}>
            <div className={styles.chartHeader}>
              <div className={styles.chartTitleGroup}>
                <h2 className={styles.sectionTitle}>Ingresos últimos 30 días</h2>
                <p className={styles.chartSub}>
                  {formatearMonto(ing.ultimos30)} en total · {formatearMonto(ing.mesAnterior)} el mes pasado
                </p>
              </div>
              <div className={styles.chartStat}>
                <span className={styles.chartStatValue}>+{formatearMonto(ing.ultimos30)}</span>
                <span className={`${styles.chartStatChange} ${styles[changeTone]}`}>
                  {badgeText ? `${badgeText} vs mes anterior` : ''}
                </span>
              </div>
            </div>

            <BarChart data={stats.series30} height={220} />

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
                  <Card key={t.id ?? t.nombre} className={styles.topItem}>
                    <span className={`${styles.topRank} ${i === 0 ? styles.topRankFirst : ''}`}>{i + 1}</span>
                    <div className={styles.topInfo}>
                      <span className={styles.topName}>{t.nombre}</span>
                      <span className={styles.topCount}>{t.cantidad} {stats.esRetail ? 'vendidos' : 'cobros'}</span>
                    </div>
                    <span className={styles.topTotal}>{formatearMonto(t.total)}</span>
                  </Card>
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
          </div>

          {/* Columna derecha */}
          <div className={styles.colDer}>
          {/* Alertas */}
          {(
            (stats.promosPorVencer?.length || 0) +
            (stats.promosVencidas?.length || 0) +
            (stats.presupuestosPendientes?.length || 0)
          ) > 0 && (
            <div className={`${styles.section} ${styles.secAlertas}`}>
              <h2 className={styles.sectionTitle}><Icono nombre="alert" size={16} /> Alertas</h2>
              <div className={styles.deudoresList}>
                {stats.promosPorVencer.map((p) => (
                  <Card key={`vence-${p.id}`} className={styles.listItem}>
                    <div className={styles.listInfo}>
                      <span className={styles.listCliente}>🎁 {p.nombre}</span>
                      <span className={styles.listServicio}>
                        vence el {new Date(p.hasta).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}
                      </span>
                    </div>
                    <Link href="/promos" className={styles.listLink}>Ver →</Link>
                  </Card>
                ))}
                {stats.promosVencidas.map((p) => (
                  <Card key={`vencida-${p.id}`} className={`${styles.listItem} ${styles.listItemWarn}`}>
                    <div className={styles.listInfo}>
                      <span className={styles.listCliente}>🎁 {p.nombre}</span>
                      <span className={styles.listServicio}>está vencida (desactivar)</span>
                    </div>
                    <Link href="/promos" className={styles.listLink}>Ver →</Link>
                  </Card>
                ))}
                {stats.presupuestosPendientes.map((p) => (
                  <Card key={`presup-${p.id}`} className={styles.listItem}>
                    <div className={styles.listInfo}>
                      <span className={styles.listCliente}>📋 Presupuesto Nº{p.numero}</span>
                      <span className={styles.listServicio}>
                        de {p.cliente?.nombre} hace {Math.max(1, Math.round((new Date() - new Date(p.creadoEn).getTime()) / 86400000))}d
                      </span>
                    </div>
                    <Link href="/presupuestos" className={styles.listLink}>Ver →</Link>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Caja de hoy (retail) */}
          {stats.esRetail && (
            <div className={styles.section}>
              <h2 className={styles.sectionTitle}>Caja de hoy</h2>
              <div className={styles.deudoresList}>
                <Card className={styles.listItem}>
                  <span className={styles.listCliente}>Ventas del día</span>
                  <span className={styles.listServicio}>{formatearMonto(stats.ventasHoy?.total)}</span>
                </Card>
                <Card className={styles.listItem}>
                  <span className={styles.listCliente}>Gastos del día</span>
                  <span className={styles.listServicio}>{formatearMonto(stats.gastosHoy)}</span>
                </Card>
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
                  <Link href="/turnos" className={styles.emptyLink}>→ Agendar turno</Link>
                </Card>
              ) : (
                <div className={styles.turnosList}>
                  {stats.proximosTurnos.map((t) => (
                    <Card key={t.id} className={styles.listItem}>
                      <div className={styles.listHora}>
                        {new Date(t.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      <div className={styles.listInfo}>
                        <span className={styles.listCliente}>{t.cliente?.nombre}</span>
                        <span className={styles.listServicio}>{t.servicio?.nombre}</span>
                      </div>
                      <Link href="/turnos" className={styles.listLink}>Ver →</Link>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Recordatorios en las próximas 24h */}
          <div className={styles.section}>
            <h2 className={styles.sectionTitle}><Icono nombre="bell" size={16} /> Recordatorios próximas 24h ({records.length})</h2>
            {records.length === 0 ? (
              <Card className={styles.emptyCard}>
                <p className={styles.emptyText}>No hay turnos por recordar. ¡Quedás al día!</p>
              </Card>
            ) : (
              <div className={styles.turnosList}>
                {records.map((t) => (
                  <Card key={t.id} className={styles.listItem}>
                    <div className={styles.listInfo}>
                      <span className={styles.listCliente}>{t.cliente?.nombre}</span>
                      <span className={styles.listServicio}>
                        {t.servicio?.nombre} · {new Date(t.fecha).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        {t.confirmado ? ' · Confirmado ✓' : ''}
                      </span>
                    </div>
                    <div className={styles.recBtns}>
                      {t.cliente?.telefono && (
                        <a
                          href={`https://wa.me/${t.cliente.telefono.replace(/[^\d]/g, '')}?text=${encodeURIComponent(`Hola ${t.cliente.nombre}! Recordale que tenés ${t.servicio?.nombre} el ${new Date(t.fecha).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })} a las ${new Date(t.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}hs${t.tokenConfirmacion ? ` por si querés confirmar tu lugar: ${window.location.origin}/confirmar/${t.tokenConfirmacion}` : ''}.`)}`}
                          target="_blank" rel="noopener noreferrer" className={styles.recLink}
                        ><Icono nombre="whatsapp" size={16} /></a>
                      )}
                      <button
                        className={styles.recMarcar}
                        onClick={() => marcarEnviado(t.id)}
                        disabled={marcando === t.id}
                        title="Marcar recordatorio enviado"
                      ><Icono nombre="check" size={16} /></button>
                    </div>
                  </Card>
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
                  <Card key={t.id} className={styles.listItem}>
                    <div className={styles.listInfo}>
                      <span className={styles.listCliente}>{t.cliente?.nombre}</span>
                      <span className={styles.listServicio}>{t.servicio?.nombre}</span>
                    </div>
                    <Link href="/ventas" className={styles.listLink}>Cobrar →</Link>
                  </Card>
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
                  <Card key={p.id} className={styles.listItem}>
                    <div className={styles.listInfo}>
                      <span className={styles.listCliente}>{p.nombre}</span>
                      <span className={styles.listServicio}>Stock: {p.stock} / mín {p.stockMinimo}</span>
                    </div>
                    <Link href="/productos" className={styles.listLink}>Reponer →</Link>
                  </Card>
                ))}
              </div>
            </div>
          )}
          </div>

          {/* Onboarding */}
          {stats.totalClientes === 0 && (
            <Card className={styles.onboardingCard}>
              <div className={styles.onboardingIcon}>🚀</div>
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
        </>
      )}
    </div>
  );
}
