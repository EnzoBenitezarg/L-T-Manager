'use client';

import { useEffect, useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import Skeleton from '@/components/ui/Skeleton';
import EmptyState from '@/components/ui/EmptyState';
import { formatearMonto } from '@/lib/formato';
import { RUBROS } from '@/lib/navegacion';
import styles from './grupo.module.css';

function etiquetaRubro(key) {
  return RUBROS.find((r) => r.key === key)?.label || key || '—';
}

export default function GrupoPage() {
  const [negocios, setNegocios] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/grupo')
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'No se pudo cargar el grupo');
        setNegocios(Array.isArray(data?.negocios) ? data.negocios : []);
      })
      .catch((e) => {
        setError(e.message);
        setNegocios([]);
      });
  }, []);

  const totales = (negocios || []).reduce(
    (acc, n) => ({
      ingresos: acc.ingresos + (n.ingresosMes || 0),
      turnos: acc.turnos + (n.turnosHoy || 0),
      deuda: acc.deuda + (n.deudoresTotal || 0),
      stock: acc.stock + (n.alertas?.stockBajo || 0),
    }),
    { ingresos: 0, turnos: 0, deuda: 0, stock: 0 }
  );

  return (
    <div className={styles.page}>
      <PageHeader
        title="Comparativo de locales"
        subtitle="Ingresos del mes, movimiento del día y pendientes de cada negocio"
      />

      {error && <Card className={styles.error}>{error}</Card>}

      {negocios === null ? (
        <Skeleton height="220px" radius="var(--r-lg)" />
      ) : negocios.length === 0 ? (
        <EmptyState
          icono="store"
          titulo="Todavía no hay locales para comparar"
          detalle="Cuando tengas más de un negocio en la cuenta, vas a ver acá la comparación."
        />
      ) : (
        <Card className={styles.tablaCard}>
          <div className={styles.scroll}>
            <table className={styles.tabla}>
              <caption className={styles.caption}>
                Resumen de {negocios.length} locales · mes en curso
              </caption>
              <thead>
                <tr>
                  <th scope="col">Local</th>
                  <th scope="col">Rubro</th>
                  <th scope="col" className={styles.num}>Ingresos del mes</th>
                  <th scope="col" className={styles.num}>Turnos hoy</th>
                  <th scope="col" className={styles.num}>Deuda</th>
                  <th scope="col" className={styles.num}>Stock bajo</th>
                </tr>
              </thead>
              <tbody>
                {negocios.map((n) => (
                  <tr key={n.id}>
                    <th scope="row" className={styles.local}>{n.nombre}</th>
                    <td>{etiquetaRubro(n.rubro)}</td>
                    <td className={styles.num}>{formatearMonto(n.ingresosMes || 0)}</td>
                    <td className={styles.num}>{n.turnosHoy ?? 0}</td>
                    <td className={`${styles.num} ${n.deudoresTotal > 0 ? styles.alerta : ''}`}>
                      {formatearMonto(n.deudoresTotal || 0)}
                    </td>
                    <td className={`${styles.num} ${n.alertas?.stockBajo > 0 ? styles.alerta : ''}`}>
                      {n.alertas?.stockBajo ?? 0}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Total</th>
                  <td />
                  <td className={styles.num}>{formatearMonto(totales.ingresos)}</td>
                  <td className={styles.num}>{totales.turnos}</td>
                  <td className={styles.num}>{formatearMonto(totales.deuda)}</td>
                  <td className={styles.num}>{totales.stock}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
