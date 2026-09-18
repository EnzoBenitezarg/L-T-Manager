// loading.js — Turnos (Next.js route-level loading boundary)
import { Skeleton } from '@/components/ui/Skeleton';

export default function TurnosLoading() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)', maxWidth: '1040px', width: '100%' }}>
      {/* PageHeader */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--sp-3)', paddingBottom: 'var(--sp-4)', borderBottom: '1px solid var(--c-border-2)' }}>
        <Skeleton width="110px" height="1.75rem" />
        <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
          <Skeleton width="150px" height="38px" radius="var(--r-md)" />
          <Skeleton width="130px" height="38px" radius="var(--r-md)" />
        </div>
      </div>

      {/* Toolbar: vista + navegador de fecha */}
      <div style={{ display: 'flex', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
        <Skeleton width="290px" height="48px" radius="var(--r-md)" />
        <Skeleton width="320px" height="48px" radius="var(--r-md)" />
      </div>

      {/* Agenda por franjas */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
        <Skeleton width="80px" height="0.7rem" />
        {[...Array(5)].map((_, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--sp-4)',
              padding: 'var(--sp-3) var(--sp-4)',
              background: 'var(--c-surface)',
              border: '1px solid var(--c-border)',
              borderLeft: '3px solid var(--c-border-strong)',
              borderRadius: 'var(--r-md)',
            }}
          >
            <Skeleton width="3.25rem" height="1.1rem" />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
              <Skeleton width={i % 2 === 0 ? '40%' : '55%'} height="0.9rem" />
              <Skeleton width="70%" height="0.75rem" />
            </div>
            <Skeleton width="96px" height="34px" radius="var(--r-md)" />
          </div>
        ))}
      </div>
    </div>
  );
}
