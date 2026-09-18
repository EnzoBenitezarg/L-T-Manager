import { RESPONSABLE, EMAIL_DATOS, EMAIL_SOPORTE } from '@/lib/legalTextos';
import styles from './ContenidoLegal.module.css';

const META = {
  emailDatos: EMAIL_DATOS,
  emailSoporte: EMAIL_SOPORTE,
  domicilio: RESPONSABLE.domicilio || '[domicilio a completar antes del lanzamiento]',
};

function interpolar(texto) {
  return texto.replace(/\{(\w+)\}/g, (coincide, clave) => META[clave] ?? coincide);
}

// Render genérico de secciones legales (parrafos + lista opcional).
export default function ContenidoLegal({ secciones = [] }) {
  return (
    <div className={styles.cuerpo}>
      {secciones.map((s) => (
        <section key={s.id} id={s.id} className={styles.seccion}>
          <h2 className={styles.titulo}>{s.titulo}</h2>
          {s.parrafos?.map((p, i) => (
            <p key={i} className={styles.parrafo}>{interpolar(p)}</p>
          ))}
          {s.lista && (
            <ul className={styles.lista}>
              {s.lista.map((item, i) => (
                <li key={i}>{interpolar(item)}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
