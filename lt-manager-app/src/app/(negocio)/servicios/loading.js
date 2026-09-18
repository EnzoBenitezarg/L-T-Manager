// loading.js — Servicios
import { Skeleton } from '@/components/ui/Skeleton';

export default function ServiciosLoading() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)', maxWidth: '880px', width: '100%' }}>
      {/* PageHeader */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--sp-3)', paddingBottom: 'var(--sp-4)', borderBottom: '1px solid var(--c-border-2)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
          <Skeleton width="120px" height="1.6rem" />
          <Skeleton width="190px" height="0.8rem" />
        </div>
        <Skeleton width="150px" height="38px" radius="var(--r-md)" />
      </div>

      {/* Lista de precios: una superficie con filas divididas */}
      <div style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)', borderRadius: 'var(--r-lg)', overflow: 'hidden' }}>
        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--sp-3)',
              padding: 'var(--sp-3) var(--sp-4)',
              borderTop: i > 0 ? '1px solid var(--c-border-2)' : 'none',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
              <Skeleton width={i % 3 === 0 ? '34%' : '48%'} height="0.95rem" />
              <Skeleton width={i % 2 === 0 ? '60%' : '42%'} height="0.7rem" />
            </div>
            <Skeleton width="72px" height="1rem" />
            <Skeleton width="36px" height="36px" radius="var(--r-md)" />
          </div>
        ))}
      </div>
    </div>
  );
}
