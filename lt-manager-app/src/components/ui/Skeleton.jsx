// Skeleton — B&T Manager
//
// Dos modos:
//   <Skeleton />                  → bloque shimmer (forma del contenido)
//   <Skeleton modo="spinner" />   → spinner circular (uso inline, carga pequeña)
//
// Props del modo shimmer:
//   width, height, radius    → dimensiones y radio del bloque
//   className                → clase adicional
//
// El spinner está preservado para retrocompatibilidad con código existente
// que usa <Skeleton ancho="..." alto="..." etiqueta="..." />.

import styles from './Skeleton.module.css';

export function Skeleton({
  // Modo del skeleton
  modo = 'shimmer', // 'shimmer' | 'spinner'
  // Shimmer props
  width = '100%',
  height = '1rem',
  radius,            // override del border-radius
  className = '',
  // Spinner props (retrocompatibilidad)
  ancho,
  alto,
  etiqueta = 'Cargando',
}) {
  // Retrocompatibilidad: si viene con las props antiguas, comportarse como spinner
  const esSpinner = modo === 'spinner' || (ancho !== undefined || alto !== undefined);

  if (esSpinner) {
    return (
      <div
        className={styles.spinnerWrap}
        role="status"
        aria-live="polite"
        style={{ width: ancho ?? 'fit-content', height: alto ?? 'fit-content' }}
      >
        <span className={styles.circulo} aria-hidden="true" />
        <span className={styles.spinnerLabel}>{etiqueta}</span>
      </div>
    );
  }

  // Modo shimmer por defecto
  const inlineStyle = {
    width,
    height,
    ...(radius ? { borderRadius: radius } : {}),
  };

  return (
    <span
      className={`${styles.shimmer} ${className}`}
      style={inlineStyle}
      role="status"
      aria-label="Cargando"
      aria-busy="true"
    />
  );
}

// Alias de exportación por defecto para no romper imports existentes
export default Skeleton;
