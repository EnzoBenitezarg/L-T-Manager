import { MARCA_PATH, MARCA_RADIO, MARCA_VIEWBOX } from '@/lib/marca';

// Logo de B&T Manager. Usa el color principal de la app: verde con letra
// blanca en modo claro, menta con letra oscura en modo oscuro. Un fondo de
// otro color puede cambiarlo con --marca-fondo y --marca-letra.
export default function Marca({ size = 32, className = '', title }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox={MARCA_VIEWBOX}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : 'true'}
      focusable="false"
    >
      <rect width="64" height="64" rx={MARCA_RADIO} style={{ fill: 'var(--marca-fondo, var(--c-accent, #0f5b47))' }} />
      <path fillRule="evenodd" d={MARCA_PATH} style={{ fill: 'var(--marca-letra, var(--c-on-accent, #fff))' }} />
    </svg>
  );
}
