import Link from 'next/link';
import ContenidoLegal from '@/components/legal/ContenidoLegal';
import { TERMINOS, LEGAL_ACTUALIZADO, VERSION_LEGAL } from '@/lib/legalTextos';
import styles from './page.module.css';

export const metadata = {
  title: 'Términos y Condiciones · B&T Manager',
  description: 'Términos y condiciones de uso de B&T Manager.',
};

export default async function TerminosPage({ searchParams }) {
  const params = await searchParams;
  const variante = params?.v === 'global' ? 'global' : 'ar';
  const secciones = TERMINOS[variante];

  return (
    <article className={styles.articulo}>
      <p className={styles.eyebrow}>Legal</p>
      <h1 className={styles.h1}>Términos y Condiciones</h1>
      <p className={styles.meta}>
        Última actualización: {LEGAL_ACTUALIZADO} · Versión {VERSION_LEGAL}
      </p>

      <div className={styles.variantes} role="tablist" aria-label="Variante legal">
        <Link
          href="/legal/terminos"
          className={`${styles.variante} ${variante === 'ar' ? styles.varianteActiva : ''}`}
          role="tab"
          aria-selected={variante === 'ar'}
        >
          Argentina
        </Link>
        <Link
          href="/legal/terminos?v=global"
          className={`${styles.variante} ${variante === 'global' ? styles.varianteActiva : ''}`}
          role="tab"
          aria-selected={variante === 'global'}
        >
          Global
        </Link>
      </div>

      <nav className={styles.anclas} aria-label="Secciones">
        <a href="#suscripcion">Suscripciones</a>
        <a href="#licencia">Licencia</a>
        <a href="#pi">Propiedad intelectual</a>
        <a href="#responsabilidad">Responsabilidad</a>
      </nav>

      <ContenidoLegal secciones={secciones} />

      <p className={styles.pie}>
        ¿Consultas? Escribinos a <a href="mailto:soporte@ltmanager.com">soporte@ltmanager.com</a>.
      </p>
    </article>
  );
}
