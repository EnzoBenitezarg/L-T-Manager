import { ImageResponse } from 'next/og';
import { DIAS_TRIAL } from '@/lib/planes';
import { MARCA_PATH, MARCA_RADIO, MARCA_VERDE, MARCA_VIEWBOX } from '@/lib/marca';

export const alt = 'B&T Manager: contáselo a Milo y queda anotado';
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
          background: '#e5f1eb',
          padding: '72px',
          color: '#14241f',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <svg width="48" height="48" viewBox={MARCA_VIEWBOX}>
            <rect width="64" height="64" rx={MARCA_RADIO} fill={MARCA_VERDE} />
            <path fill="#ffffff" fillRule="evenodd" d={MARCA_PATH} />
          </svg>
          <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: -0.4 }}>B&amp;T Manager</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>
            Contáselo a Milo y queda anotado.
          </div>
          <div style={{ fontSize: 30, color: '#3c574c' }}>Turnos, caja, fiado y stock de tu negocio.</div>
        </div>

        <div style={{ display: 'flex', gap: 14, fontSize: 20, color: '#0f5b47' }}>
          <span>11 rubros</span>
          <span>·</span>
          <span>{`${DIAS_TRIAL} días gratis`}</span>
          <span>·</span>
          <span>Sin comisión por turno</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
