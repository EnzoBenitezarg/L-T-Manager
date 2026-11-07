import Link from 'next/link';
import ContenidoLegal from '@/components/legal/ContenidoLegal';
import { PRIVACIDAD, LEGAL_ACTUALIZADO, VERSION_LEGAL } from '@/lib/legalTextos';
import styles from './page.module.css';

export const metadata = {
  title: 'Política de Privacidad · B&T Manager',
  description: 'Cómo B&T Manager trata y protege los datos personales (Ley 25.326 y RGPD).',
};

export default async function PrivacidadPage({ searchParams }) {
  const params = await searchParams;
  const variante = params?.v === 'global' ? 'global' : 'ar';
  const secciones = PRIVACIDAD[variante];

  return (
    <article className={styles.articulo}>
      <p className={styles.eyebrow}>Legal</p>
      <h1 className={styles.h1}>Política de Privacidad</h1>
      <p className={styles.meta}>
        Última actualización: {LEGAL_ACTUALIZADO} · Versión {VERSION_LEGAL}
      </p>

      <div className={styles.variantes} role="tablist" aria-label="Variante legal">
        <Link
          href="/legal/privacidad"
          className={`${styles.variante} ${variante === 'ar' ? styles.varianteActiva : ''}`}
          role="tab"
          aria-selected={variante === 'ar'}
        >
          Argentina (Ley 25.326)
        </Link>
        <Link
          href="/legal/privacidad?v=global"
          className={`${styles.variante} ${variante === 'global' ? styles.varianteActiva : ''}`}
          role="tab"
          aria-selected={variante === 'global'}
        >
          Global (RGPD)
        </Link>
      </div>

      <p className={styles.intro}>
        {variante === 'global'
          ? 'Esta variante aplica a usuarios fuera de Argentina y sigue los Arts. 13-14 del RGPD.'
          : 'Esta variante aplica a usuarios de Argentina y sigue la Ley 25.326 de Protección de Datos Personales.'}
      </p>

      <ContenidoLegal secciones={secciones} />

      <p className={styles.pie}>
        ¿Dudas sobre tus datos? Escribinos a <a href="mailto:privacidad@ltmanager.com">privacidad@ltmanager.com</a>.
        Ver también el{' '}
        <Link href="/legal/seguridad">Aviso de seguridad y retención</Link> y la{' '}
        <Link href="/legal/cookies">Política de Cookies</Link>.
      </p>
    </article>
  );
}
