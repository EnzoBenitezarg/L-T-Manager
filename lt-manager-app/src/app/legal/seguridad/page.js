import Link from 'next/link';
import ContenidoLegal from '@/components/legal/ContenidoLegal';
import { RETENCION, CANAL_SEGURIDAD, PLAZO_NOTIFICACION_BRECHAS } from '@/lib/retencion';
import { LEGAL_ACTUALIZADO } from '@/lib/legalTextos';
import styles from './page.module.css';

export const metadata = {
  title: 'Seguridad y privacidad de datos · B&T Manager',
  description: 'Medidas de seguridad, plazos de retención y notificación de brechas.',
};

const SECCIONES = [
  {
    id: 'medidas',
    titulo: '1. Medidas de seguridad vigentes',
    lista: [
      'Contraseñas cifradas con bcrypt (nunca se guardan en texto plano).',
      'Cookie de sesión firmada y httpOnly.',
      'Control de acceso por rol (dueño, admin, empleado, cliente) y por negocio: cada negocio solo accede a sus datos (tenant-scope por negocioId).',
      'Validación de datos en el servidor y registro de auditoría de acciones sensibles.',
      'Backups de la base de datos.',
    ],
  },
  {
    id: 'brechas',
    titulo: `2. Notificación de brechas (${PLAZO_NOTIFICACION_BRECHAS})`,
    parrafos: [
      `Si detectamos una brecha de seguridad que pueda afectar tus derechos, notificaremos a los afectados y a la autoridad competente dentro de las ${PLAZO_NOTIFICACION_BRECHAS} cuando corresponda (RGPD Art. 33 y estándar que prevén las reformas de la ley argentina).`,
      'Mantenemos un registro interno de incidentes con su detección, contención y resolución.',
    ],
  },
  {
    id: 'reporte',
    titulo: '3. Cómo reportar un problema de seguridad',
    parrafos: [
      `Si encontrás una vulnerabilidad o detectás un posible incidente, escribinos a ${CANAL_SEGURIDAD}. Agradecemos que nos des tiempo razonable para corregirlo antes de divulgarlo públicamente.`,
    ],
  },
];

export default function SeguridadPage() {
  return (
    <article className={styles.articulo}>
      <p className={styles.eyebrow}>Legal</p>
      <h1 className={styles.h1}>Seguridad, retención y brechas</h1>
      <p className={styles.meta}>Última actualización: {LEGAL_ACTUALIZADO}</p>

      <ContenidoLegal secciones={SECCIONES} />

      <section className={styles.tablaSeccion}>
        <h2 className={styles.titulo}>4. Plazos de retención de datos</h2>
        <div className={styles.tablaWrap}>
          <table className={styles.tabla}>
            <thead>
              <tr>
                <th scope="col">Dato</th>
                <th scope="col">Plazo</th>
                <th scope="col">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {RETENCION.map((fila) => (
                <tr key={fila.entidad}>
                  <th scope="row">{fila.entidad}</th>
                  <td>{fila.plazo}</td>
                  <td>{fila.detalle}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className={styles.pie}>
        Ver también la <Link href="/legal/privacidad">Política de Privacidad</Link> y la{' '}
        <Link href="/legal/cookies">Política de Cookies</Link>.
      </p>
    </article>
  );
}
