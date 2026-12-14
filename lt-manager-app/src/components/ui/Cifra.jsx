// Cifra: un número (o un texto con números) que todavía se está cargando.
// Mientras carga muestra un hueco gris del ancho aproximado, nunca un "0" falso;
// cuando llega el dato aparece suave, con dígitos de ancho fijo para que no salte.
//
//   <Cifra cargando={loading}>{turnos.length} turnos</Cifra>
//   <Cifra cargando={loading} ancho="2ch">{pendientes.length}</Cifra>

import styles from './Cifra.module.css';

export default function Cifra({ cargando, ancho = '3ch', children }) {
  if (cargando) {
    return (
      <span
        className={styles.hueco}
        style={{ '--ancho': ancho }}
        role="status"
        aria-label="Cargando"
      />
    );
  }
  return <span className={styles.cifra}>{children}</span>;
}
