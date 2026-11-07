import { redirect, notFound } from 'next/navigation';
import prisma from '@/lib/prisma';
import { getUsuario } from '@/lib/auth';
import { esAdmin, construirResumenAdmin, registrarAccesoAdmin } from '@/lib/admin';
import { planPorKey } from '@/lib/planes';
import { RUBROS } from '@/lib/navegacion';
import { formatearMonto } from '@/lib/formato';
import StatCard from '@/components/ui/StatCard';
import PageHeader from '@/components/ui/PageHeader';
import Pill from '@/components/ui/Pill';
import EmptyState from '@/components/ui/EmptyState';
import Icono from '@/components/ui/Icono';
import FeedbackTickets from './FeedbackTickets';
import styles from './page.module.css';

export const metadata = {
  title: 'Panel de administración · B&T Manager',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

const RUBRO_LABEL = Object.fromEntries(RUBROS.map((r) => [r.key, r.label]));

function etiquetaDia(fecha) {
  return new Date(`${fecha}T12:00:00`).toLocaleDateString('es-AR', {
    weekday: 'short',
    day: 'numeric',
  });
}

function diasDesde(fecha) {
  return Math.max(0, Math.round((Date.now() - new Date(fecha).getTime()) / 86400000));
}

function fechaCorta(fecha) {
  return new Date(fecha).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
}

// Lista con barra proporcional y el valor SIEMPRE visible (sin depender de hover).
function MiniBarra({ items, maxValor, formatearLabel, tituloVacio, detalleVacio }) {
  if (!items.length) {
    return (
      <EmptyState
        className={styles.emptyInline}
        icono="info"
        titulo={tituloVacio}
        detalle={detalleVacio}
      />
    );
  }
  return (
    <div className={styles.miniRows}>
      {items.map((it) => {
        const ancho = it.cantidad > 0 ? Math.max(5, Math.round((it.cantidad / maxValor) * 100)) : 0;
        return (
          <div key={it.clave} className={styles.miniRow}>
            <div className={styles.miniInfo}>
              <span className={styles.miniNombre}>{formatearLabel(it)}</span>
              <span className={styles.barTrack}>
                {ancho > 0 && <span className={styles.barFill} style={{ width: `${ancho}%` }} />}
              </span>
            </div>
            <span className={styles.miniValor}>{it.cantidad}</span>
          </div>
        );
      })}
    </div>
  );
}

export default async function AdminPage() {
  const usuario = await getUsuario();
  if (!usuario) redirect('/login');
  if (!esAdmin(usuario)) notFound();
  await registrarAccesoAdmin(usuario);

  const resumen = await construirResumenAdmin();
  const { crecimiento, actividadHoy, suscripciones, negociosEnRiesgo } = resumen;

  // Tickets de soporte: feedback con estado y respuesta del creador.
  const tickets = await prisma.feedback.findMany({
    take: 30,
    orderBy: { creadoEn: 'desc' },
    select: {
      id: true,
      tipo: true,
      estado: true,
      mensaje: true,
      ruta: true,
      respuesta: true,
      creadoEn: true,
      negocio: { select: { nombre: true } },
    },
  });
  const ticketsProps = tickets.map((f) => ({
    id: f.id,
    tipo: f.tipo,
    estado: f.estado,
    mensaje: f.mensaje,
    ruta: f.ruta || null,
    respuesta: f.respuesta || null,
    fecha: fechaCorta(f.creadoEn),
    negocioNombre: f.negocio?.nombre || '',
  }));

  const maxAltas = Math.max(...crecimiento.altasPorDia.map((d) => d.cantidad), 1);
  const maxRubro = Math.max(...crecimiento.porRubro.map((r) => r.cantidad), 1);
  const maxPlan = Math.max(...crecimiento.porPlan.map((p) => p.cantidad), 1);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Panel de administración"
        subtitle={new Date().toLocaleDateString('es-AR', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        })}
      />

      <section className={styles.statsGrid} aria-label="Resumen general">
        <StatCard icono="store" label="Negocios" valor={crecimiento.negociosTotales} />
        <StatCard icono="zap" label="Activos 7 días" valor={crecimiento.negociosActivos7dias} />
        <StatCard icono="calendar" label="Turnos hoy" valor={actividadHoy.turnosCreadosHoy} />
        <StatCard icono="package" label="Ventas hoy" valor={actividadHoy.ventasCreadasHoy} />
        <StatCard
          icono="cash"
          label="Ingreso mensual est."
          valor={formatearMonto(suscripciones.ingresoEstimadoMensual)}
        />
      </section>

      <div className={styles.columnas}>
        <div className={styles.col}>
          <section className={styles.panel} aria-label="Crecimiento">
            <header className={styles.panelHead}>
              <h2 className={styles.panelTitle}>Crecimiento</h2>
            </header>

            <div className={styles.panelSection}>
              <div className={styles.sectionHead}>
                <h3 className={styles.sectionTitle}>Altas de negocios</h3>
                <p className={styles.sectionMeta}>Por día, últimos 14 días</p>
              </div>
              <div className={styles.miniRows}>
                {crecimiento.altasPorDia.map((d) => {
                  const ancho = d.cantidad > 0 ? Math.max(5, Math.round((d.cantidad / maxAltas) * 100)) : 0;
                  return (
                    <div key={d.fecha} className={styles.miniRow}>
                      <div className={styles.miniInfo}>
                        <span className={styles.miniNombre}>{etiquetaDia(d.fecha)}</span>
                        <span className={styles.barTrack}>
                          {ancho > 0 && <span className={styles.barFill} style={{ width: `${ancho}%` }} />}
                        </span>
                      </div>
                      <span className={styles.miniValor}>{d.cantidad}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className={styles.panelSection}>
              <div className={styles.sectionHead}>
                <h3 className={styles.sectionTitle}>Por rubro</h3>
              </div>
              <MiniBarra
                items={crecimiento.porRubro.map((r) => ({ clave: r.rubro, ...r }))}
                maxValor={maxRubro}
                formatearLabel={(it) => RUBRO_LABEL[it.rubro] || it.rubro}
                tituloVacio="Todavía no hay negocios"
                detalleVacio="Cuando se registre el primer negocio, aparece acá la distribución por rubro."
              />
            </div>

            <div className={styles.panelSection}>
              <div className={styles.sectionHead}>
                <h3 className={styles.sectionTitle}>Por plan (confirmado)</h3>
              </div>
              <MiniBarra
                items={crecimiento.porPlan.map((p) => ({ clave: p.plan, ...p }))}
                maxValor={maxPlan}
                formatearLabel={(it) => planPorKey(it.plan)?.nombre || it.plan}
                tituloVacio="Sin planes confirmados"
                detalleVacio="Nadie confirmó un plan todavía."
              />
            </div>
          </section>
        </div>

        <div className={styles.col}>
          <section className={styles.panel} aria-label="Suscripciones">
            <header className={styles.panelHead}>
              <h2 className={styles.panelTitle}>Suscripciones / planes</h2>
            </header>

            <div className={styles.panelSection}>
              <div className={styles.planGrid}>
                <div className={styles.planCell}>
                  <span className={styles.planValue}>{suscripciones.activas}</span>
                  <Pill tone="green">Activas</Pill>
                </div>
                <div className={styles.planCell}>
                  <span className={styles.planValue}>{suscripciones.enPrueba}</span>
                  <Pill tone="accent">En prueba</Pill>
                </div>
                <div className={styles.planCell}>
                  <span className={styles.planValue}>{suscripciones.canceladas}</span>
                  <Pill tone="red">Canceladas</Pill>
                </div>
                <div className={styles.planCell}>
                  <span className={styles.planValue}>{suscripciones.porVencer7dias}</span>
                  <Pill tone="yellow">Vencen en 7 días</Pill>
                </div>
              </div>

              <div className={styles.planIngreso}>
                <span className={styles.planIngresoLabel}>Ingreso mensual estimado</span>
                <span className={styles.planIngresoValor}>
                  {formatearMonto(suscripciones.ingresoEstimadoMensual)}
                </span>
              </div>
            </div>
          </section>

          <section className={styles.panel} aria-label="Negocios en riesgo">
            <header className={styles.panelHead}>
              <h2 className={styles.panelTitle}>Negocios en riesgo</h2>
              {negociosEnRiesgo.length > 0 && (
                <span className={styles.panelBadge}>{negociosEnRiesgo.length}</span>
              )}
            </header>

            <div className={styles.panelSection}>
              {negociosEnRiesgo.length === 0 ? (
                <EmptyState
                  className={styles.emptyInline}
                  icono="check"
                  titulo="No hay negocios en riesgo"
                  detalle="Todos los negocios con más de 48 horas registraron al menos un turno o una venta."
                />
              ) : (
                <div className={styles.rows}>
                  {negociosEnRiesgo.map((n) => (
                    <div key={n.negocioId} className={styles.rowItem}>
                      <div className={styles.riesgoInfo}>
                        <span className={styles.riesgoNombre}>{n.nombre}</span>
                        <span className={styles.riesgoMeta}>
                          {n.email || 'sin email'} · creado hace {diasDesde(n.creadoEn)}{' '}
                          {diasDesde(n.creadoEn) === 1 ? 'día' : 'días'}
                        </span>
                      </div>
                      {n.mailto && (
                        <a className={styles.riesgoMail} href={n.mailto}>
                          <Icono nombre="mail" size={15} />
                          Escribir
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      <section className={styles.panel} aria-label="Tickets de soporte">
        <header className={styles.panelHead}>
          <h2 className={styles.panelTitle}>Tickets de soporte</h2>
          {ticketsProps.length > 0 && (
            <span className={styles.panelBadge}>{ticketsProps.length}</span>
          )}
        </header>

        <div className={styles.panelSection}>
          {ticketsProps.length === 0 ? (
            <EmptyState
              className={styles.emptyInline}
              icono="message"
              titulo="Sin tickets todavía"
              detalle="Los mensajes de los usuarios aparecen acá como tickets, listos para seguirlos."
            />
          ) : (
            <FeedbackTickets tickets={ticketsProps} />
          )}
        </div>
      </section>
    </div>
  );
}