// loading.js — Clientes
import { Skeleton } from '@/components/ui/Skeleton';

export default function ClientesLoading() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)', maxWidth: '1040px', width: '100%' }}>
      {/* PageHeader */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--sp-3)', paddingBottom: 'var(--sp-4)', borderBottom: '1px solid var(--c-border-2)' }}>
        <Skeleton width="110px" height="1.75rem" />
        <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
          <Skeleton width="104px" height="38px" radius="var(--r-md)" />
          <Skeleton width="132px" height="38px" radius="var(--r-md)" />
        </div>
      </div>

      {/* Barra de herramientas */}
      <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
        <Skeleton width="100%" height="40px" radius="var(--r-md)" />
        <Skeleton width="128px" height="40px" radius="var(--r-md)" />
      </div>

      {/* Lista de clientes: una superficie con filas divididas */}
      <div style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)', borderRadius: 'var(--r-lg)', overflow: 'hidden' }}>
        {[...Array(7)].map((_, i) => (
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
            <Skeleton width="38px" height="38px" radius="var(--r-full)" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
              <Skeleton width={i % 3 === 0 ? '120px' : i % 3 === 1 ? '160px' : '140px'} height="0.85rem" />
              <Skeleton width={i % 2 === 0 ? '200px' : '170px'} height="0.7rem" />
            </div>
            <Skeleton width="76px" height="24px" radius="var(--r-full)" />
            <Skeleton width="36px" height="36px" radius="var(--r-md)" />
          </div>
        ))}
      </div>
    </div>
  );
}
