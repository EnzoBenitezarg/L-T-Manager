'use client';

import Link from 'next/link';
import Button from '@/components/ui/Button';
import ContenidoLegal from '@/components/legal/ContenidoLegal';
import { EVENTO_ABRIR_COOKIES } from '@/components/ui/CookieBanner';
import { revocarConsentimiento, VERSION_COOKIES } from '@/lib/consentimiento';
import styles from './page.module.css';

const SECCIONES = [
  {
    id: 'que-son',
    titulo: '1. Qué son las cookies',
    parrafos: [
      'Las cookies son pequeños archivos que el navegador guarda para recordar información entre visitas. También usamos almacenamiento local (localStorage) con fines similares, como recordar tu tema claro u oscuro o tus preferencias de cookies.',
    ],
  },
  {
    id: 'necesarias',
    titulo: '2. Cookies necesarias',
    parrafos: [
      'Son imprescindibles para que la app funcione y no requieren consentimiento. Sin ellas no podrías iniciar sesión ni mantener la sesión abierta.',
    ],
    lista: [
      'Sesión (lt_session): identifica tu sesión iniciada. Duración: hasta que cerrás sesión o vence la cookie.',
      'Preferencias de tema (lt-theme): recuerda si usás modo claro u oscuro.',
      'Preferencia de cookies (lt_consentimiento_cookies): guarda tu decisión para no volver a preguntarte.',
    ],
  },
  {
    id: 'analitica',
    titulo: '3. Cookies de analítica (opcionales)',
    parrafos: [
      'Nos ayudan a entender cómo se usa la app para mejorarla. Hoy no tenemos analítica de terceros activa: dejamos el gancho listo para cuando se incorpore, y en ese momento solo se cargará si las aceptás.',
    ],
  },
  {
    id: 'terceros-cookies',
    titulo: '4. Cookies de terceros',
    parrafos: [
      'Algunas funciones se apoyan en terceros. Por ejemplo, si iniciás sesión con Google, Google puede fijar sus propias cookies. Cuando se conecte MercadoPago para pagos, podrá fijar cookies de pago.',
    ],
  },
  {
    id: 'vida',
    titulo: '5. Vida útil y finalidad',
    parrafos: [
      'Las cookies necesarias viven lo que dura tu sesión o tu preferencia guardada. No usamos cookies para publicidad ni para vender datos.',
    ],
  },
];

export default function CookiesPage() {
  function abrirPreferencias() {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(EVENTO_ABRIR_COOKIES));
    }
  }

  function revocar() {
    revocarConsentimiento();
    abrirPreferencias();
  }

  return (
    <article className={styles.articulo}>
      <p className={styles.eyebrow}>Legal</p>
      <h1 className={styles.h1}>Política de Cookies</h1>
      <p className={styles.meta}>Versión {VERSION_COOKIES}</p>

      <ContenidoLegal secciones={SECCIONES} />

      <div className={styles.gestor}>
        <h2 className={styles.gestorTitulo}>Centro de gestión</h2>
        <p className={styles.gestorTexto}>
          Podés revisar o revocar tu consentimiento en cualquier momento. Revocar el consentimiento
          vuelve a mostrar el aviso para que elijas de nuevo.
        </p>
        <div className={styles.gestorAcciones}>
          <Button type="button" variant="secondary" size="sm" onClick={abrirPreferencias}>
            Revisar mis preferencias
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={revocar}>
            Revocar consentimiento
          </Button>
        </div>
      </div>

      <p className={styles.pie}>
        ¿Dudas? Escribinos a <a href="mailto:privacidad@ltmanager.com">privacidad@ltmanager.com</a>.
        Ver también la <Link href="/legal/privacidad">Política de Privacidad</Link>.
      </p>
    </article>
  );
}
