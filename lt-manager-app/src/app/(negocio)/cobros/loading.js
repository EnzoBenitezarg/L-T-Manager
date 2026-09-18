// loading.js — Cobros (Next.js route-level loading boundary)
import { Skeleton } from '@/components/ui/Skeleton';

export default function CobrosLoading() {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--sp-5)',
        maxWidth: '1040px',
        margin: '0 auto',
        width: '100%',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 'var(--sp-3)',
        }}
      >
        <div>
          <Skeleton width="150px" height="26px" />
          <div style={{ marginTop: 'var(--sp-2)' }}>
            <Skeleton width="280px" height="15px" />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
          <Skeleton width="120px" height="38px" />
          <Skeleton width="150px" height="38px" />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 'var(--sp-3)' }}>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              background: 'var(--c-surface)',
              padding: 'var(--sp-4)',
              borderRadius: 'var(--r-lg)',
              border: '1px solid var(--c-border)',
            }}
          >
            <Skeleton width="90px" height="13px" />
            <div style={{ marginTop: 'var(--sp-2)' }}>
              <Skeleton width="130px" height="26px" />
            </div>
            <div style={{ marginTop: 'var(--sp-2)' }}>
              <Skeleton width="110px" height="12px" />
            </div>
          </div>
        ))}
      </div>

      <Skeleton width="320px" height="48px" radius="var(--r-full)" />

      <div
        style={{
          background: 'var(--c-surface)',
          borderRadius: 'var(--r-lg)',
          border: '1px solid var(--c-border)',
          overflow: 'hidden',
        }}
      >
        <div style={{ padding: 'var(--sp-3) var(--sp-4)' }}>
          <Skeleton width="200px" height="13px" />
        </div>
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            style={{
              padding: 'var(--sp-3) var(--sp-4)',
              borderTop: '1px solid var(--c-border-2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 'var(--sp-4)',
            }}
          >
            <div style={{ minWidth: 0 }}>
              <Skeleton width="180px" height="16px" />
              <div style={{ marginTop: 'var(--sp-2)' }}>
                <Skeleton width="120px" height="13px" />
              </div>
            </div>
            <Skeleton width="80px" height="20px" />
          </div>
        ))}
      </div>
    </div>
  );
}
