import { useMemo } from 'react';
import { tramosDelDia, textoTramos } from '@/lib/disponibilidad';
import { formatearCuit } from '@/lib/paginaNegocio';
import { SEMANA } from './utilidades';
import styles from './negocio.module.css';
import piezas from './piezas.module.css';

// Columna de datos útiles: horarios de la semana, la ficha del rubro y los
// datos fiscales cuando es una empresa. En el celular va debajo de la acción.
export default function Lateral({ datos, pagina, mapa, esTurnos }) {
  const semana = useMemo(
    () => SEMANA.map(({ dia, nombre }) => ({ dia, nombre, texto: textoTramos(tramosDelDia(datos.horarios, datos.reglas, dia)) })),
    [datos]
  );
  const hoyDia = new Date().getDay();
  const empresa = pagina.empresa || {};
  const conEmpresa = empresa.razonSocial || empresa.cuit || empresa.iva;

  return (
    <aside className={styles.lateral} aria-label="Información del negocio">
      <section className={styles.tarjeta} aria-labelledby="lat-horarios">
        <h2 className={styles.tarjetaTitulo} id="lat-horarios">Horarios</h2>
        <dl className={styles.semana}>
          {semana.map((d) => (
            <div key={d.dia} className={d.dia === hoyDia ? styles.esHoy : ''}>
              <dt>{d.nombre}</dt>
              <dd>{d.texto === 'cerrado' ? 'Cerrado' : d.texto}</dd>
            </div>
          ))}
        </dl>
      </section>

      {(pagina.ficha.length > 0 || pagina.direccion) && (
        <section className={styles.tarjeta} aria-labelledby="lat-datos">
          <h2 className={styles.tarjetaTitulo} id="lat-datos">Bueno saber</h2>
          <dl className={styles.ficha}>
            {pagina.direccion && (
              <div>
                <dt>Dirección</dt>
                <dd>
                  {pagina.direccion}
                  {mapa && <a href={mapa} target="_blank" rel="noreferrer" className={styles.enlace}>Ver en el mapa</a>}
                </dd>
              </div>
            )}
            {pagina.ficha.map((f) => (
              <div key={f.key}>
                <dt>{f.label}</dt>
                <dd>{f.valor}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {conEmpresa && (
        <section className={styles.tarjeta} aria-labelledby="lat-empresa">
          <h2 className={styles.tarjetaTitulo} id="lat-empresa">Datos de la empresa</h2>
          <dl className={styles.ficha}>
            {empresa.razonSocial && (
              <div>
                <dt>Razón social</dt>
                <dd>{empresa.razonSocial}</dd>
              </div>
            )}
            {empresa.cuit && (
              <div>
                <dt>CUIT</dt>
                <dd className={piezas.cifras}>{formatearCuit(empresa.cuit)}</dd>
              </div>
            )}
            {empresa.iva && (
              <div>
                <dt>IVA</dt>
                <dd>{empresa.iva}</dd>
              </div>
            )}
            {pagina.email && (
              <div>
                <dt>Email</dt>
                <dd><a href={`mailto:${pagina.email}`} className={styles.enlace}>{pagina.email}</a></dd>
              </div>
            )}
          </dl>
        </section>
      )}

      {datos.cancelaciones?.horasLimite && esTurnos && (
        <p className={styles.notaChica}>
          Podés cancelar o cambiar tu turno desde el link que te llega al reservar
          {datos.cancelaciones.sePierdeSenia ? `, hasta ${Number(datos.cancelaciones.horasLimite) || 6} h antes para no perder la seña` : ''}.
        </p>
      )}
    </aside>
  );
}
