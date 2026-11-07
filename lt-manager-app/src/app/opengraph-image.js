import { ImageResponse } from 'next/og';

export const alt = 'B&T Manager — Turnos, cobros y stock sin salir de WhatsApp';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#06060A',
          padding: '72px',
          color: '#F5F5F7',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: '#8B5CF6',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 26,
              fontWeight: 700,
            }}
          >
            B
          </div>
          <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: -0.4 }}>B&amp;T Manager</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>
            Turnos, cobros y stock en orden
          </div>
          <div style={{ fontSize: 30, color: '#A1A1AA' }}>sin salir de WhatsApp.</div>
        </div>

        <div style={{ display: 'flex', gap: 14, fontSize: 20, color: '#8B5CF6' }}>
          <span>11 rubros</span>
          <span>·</span>
          <span>14 días gratis</span>
          <span>·</span>
          <span>Sin comisión por turno</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
