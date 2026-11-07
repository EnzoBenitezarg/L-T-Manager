// loading.js — Dashboard (Next.js route-level loading boundary)
// Muestra la forma del dashboard con shimmers mientras carga la ruta.
import { Skeleton } from '@/components/ui/Skeleton';
import styles from './dashboard.module.css';

export default function DashboardLoading() {
  return (
    <div className={styles.page}>
      {/* Saludo + fecha */}
      <div className={styles.loadingHead}>
        <Skeleton width="180px" height="1.5rem" radius="var(--r-sm)" />
        <Skeleton width="260px" height="0.9rem" radius="var(--r-sm)" />
      </div>

      {/* Panel "Hoy" (misma grilla 1/3 que .hoyPanel) */}
      <div className={styles.loadingHoy}>
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} height="104px" radius="var(--r-xl)" />
        ))}
      </div>

      {/* KPIs (misma grilla 2/4 que .statsGrid) */}
      <div className={styles.loadingGrid}>
        {[...Array(4)].map((_, i) => (
          <div key={i} className={styles.loadingCard}>
            <Skeleton width="36px" height="36px" radius="var(--r-md)" />
            <Skeleton width="80%" height="1.25rem" radius="var(--r-sm)" />
            <Skeleton width="60%" height="0.8rem" radius="var(--r-sm)" />
          </div>
        ))}
      </div>

      {/* Gráfico */}
      <div className={styles.loadingCard}>
        <Skeleton width="160px" height="1rem" radius="var(--r-sm)" />
        <Skeleton width="100%" height="220px" radius="var(--r-md)" />
      </div>

      {/* Lista (próximos turnos / recordatorios) */}
      <div className={styles.loadingCard}>
        <Skeleton width="140px" height="1rem" radius="var(--r-sm)" />
        {[...Array(4)].map((_, i) => (
          <div key={i} className={styles.loadingFila}>
            <div className={styles.loadingFilaTexto}>
              <Skeleton width="60%" height="0.875rem" radius="var(--r-sm)" />
              <Skeleton width="40%" height="0.75rem" radius="var(--r-sm)" />
            </div>
            <Skeleton width="60px" height="24px" radius="var(--r-full)" />
          </div>
        ))}
      </div>
    </div>
  );
}
