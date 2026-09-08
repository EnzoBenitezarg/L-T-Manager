'use client';

import { useState, useEffect, useCallback } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import Pill from '@/components/ui/Pill';
import EmptyState from '@/components/ui/EmptyState';
import styles from './mizona.module.css';

const ESTADOS = {
  PENDIENTE: { label: 'Pendiente', tone: 'yellow' },
  COMPLETADO: { label: 'Completado', tone: 'green' },
  CANCELADO: { label: 'Cancelado', tone: 'red' },
  NO_SHOW: { label: 'No asistió', tone: 'neutral' },
  FALTA_PAGAR: { label: 'Falta pagar', tone: 'red' },
};

export default function MiZonaPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ahora, setAhora] = useState(0);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/mizona');
    const d = await res.json();
    if (res.ok) {
      setAhora(Date.now());
      setData(d);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  return (
    <div className={styles.page}>
      <PageHeader title="Mi zona" subtitle={data?.miembro ? 'Tu agenda' : 'Tu negocio hoy'} />

      {loading ? (
        <div className={styles.empty}>Cargando...</div>
      ) : (
        <>
          {data?.comisiones && (
            <Card className={styles.comisionesCard}>
              <h2 className={styles.cardTitle}>Mis comisiones</h2>
              <div className={styles.comisionesTotal}>${Number(data.comisiones.total).toLocaleString('es-AR')}</div>
              <div className={styles.comisionesCant}>
                {data.comisiones.cantidad} cobro{data.comisiones.cantidad !== 1 ? 's' : ''}
              </div>
            </Card>
          )}

          <h2 className={styles.sectionTitle}>Tus turnos</h2>
          {data?.turnos.length === 0 ? (
            <EmptyState icono="calendar" titulo="Sin turnos" detalle="No tenés turnos asignados todavía." />
          ) : (
            <div className={styles.grid}>
              {data?.turnos.map((t) => {
                const est = ESTADOS[t.estado] || ESTADOS.PENDIENTE;
                const pasado = new Date(t.fecha).getTime() < ahora && t.estado !== 'COMPLETADO';
                return (
                  <Card key={t.id} className={`${styles.turnoCard} ${pasado ? styles.pasado : ''}`}>
                    <div className={styles.cliente}>{t.cliente?.nombre || 'Cliente'}</div>
                    <div className={styles.servicio}>{t.servicio?.nombre}</div>
                    <div className={styles.fecha}>{new Date(t.fecha).toLocaleString('es-AR')}</div>
                    <div className={styles.badgeRow}>
                      <Pill tone={est.tone}>{est.label}</Pill>
                      {t.confirmado && <span className={styles.confirmado}>✓ Confirmado</span>}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}