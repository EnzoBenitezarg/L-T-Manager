import Link from 'next/link';
import { getUsuario } from '@/lib/auth';
import { DIAS_TRIAL, PLANES, debeElegirPlan } from '@/lib/planes';
import { TIPOS } from '@/lib/permisos';
import { MAIL_SOPORTE } from '@/lib/contacto';
import { SEGMENTOS } from '@/lib/landingRubros';
import Marca from '@/components/ui/Marca';
import Encabezado from '@/components/landing/inicio/Encabezado';
import Portada from '@/components/landing/inicio/Portada';
import Pantalla from '@/components/landing/inicio/Pantalla';
import Pedido from '@/components/landing/inicio/Pedido';
import UnDia from '@/components/landing/inicio/UnDia';
import Confianza from '@/components/landing/inicio/Confianza';
import Movimiento from '@/components/landing/inicio/Movimiento';
import Empezar from '@/components/landing/inicio/Empezar';
import Precios from '@/components/landing/inicio/Precios';
import Preguntas from '@/components/landing/inicio/Preguntas';
import Cierre from '@/components/landing/inicio/Cierre';
import { SECCIONES } from '@/components/landing/inicio/enlaces';
import styles from './inicio.module.css';

const BASE = process.env.APP_URL || 'http://localhost:3000';

export const metadata = {
  metadataBase: new URL(BASE),
  title: 'B&T Manager: turnos, caja y fiado para barberías y estéticas',
  description:
    `Contale a Milo qué pasó en el local y te deja listos los turnos, la caja, el fiado y el stock. Probá ${DIAS_TRIAL} días gratis, sin tarjeta y sin comisión por turno.`,
  alternates: { canonical: '/' },
  openGraph: {
    title: 'B&T Manager: turnos, caja y fiado para barberías y estéticas',
    description:
      'Turnos, cobros, fiado y stock en una pantalla. Le pedís algo, te lo propone y vos aprobás con un clic.',
    type: 'website',
    url: BASE,
    siteName: 'B&T Manager',
    locale: 'es_AR',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'B&T Manager: turnos, caja y fiado para barberías y estéticas',
    description: `Turnos, cobros, fiado y stock en una pantalla. Probá ${DIAS_TRIAL} días gratis.`,
  },
};

const JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'B&T Manager',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  inLanguage: 'es-AR',
  url: BASE,
  description:
    'Sistema de gestión para negocios chicos con un agente que propone acciones y las ejecuta con aprobación.',
  offers: PLANES.map((plan) => ({
    '@type': 'Offer',
    name: plan.nombre,
    price: plan.precioNumero,
    priceCurrency: 'ARS',
    description: plan.tagline,
  })),
  publisher: {
    '@type': 'Organization',
    name: 'B&T Software',
    url: BASE,
  },
};

export default async function LandingPage() {
  const usuario = await getUsuario();
  const destino = !usuario
    ? null
    : usuario.tipo === TIPOS.CLIENTE
      ? '/cuenta'
      : debeElegirPlan(usuario)
        ? '/plan'
        : '/dashboard';

  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#contenido">
        Saltar al contenido
      </a>

      <Encabezado destino={destino} />

      <main id="contenido">
        <Portada destino={destino} />
        <Pantalla />
        <Pedido />
        <UnDia />
        <Confianza />
        <Empezar />
        <Precios />
        <Preguntas />
        <Cierre destino={destino} />
      </main>

      <footer className={styles.pie}>
        <div className={`${styles.contenedor} ${styles.pieInt}`}>
          <div className={styles.pieMarca}>
            <Link href="/" className={styles.marca}>
              <Marca size={30} className={styles.marcaCara} />
              B&amp;T Manager
            </Link>
            <p>Turnos, caja, fiado y stock para negocios chicos de Argentina.</p>
          </div>
          <nav className={styles.pieCol} aria-labelledby="pie-producto">
            <h2 id="pie-producto">Producto</h2>
            <ul>
              {SECCIONES.map((l) => (
                <li key={l.href}>
                  <a href={l.href}>{l.texto}</a>
                </li>
              ))}
              <li>
                <Link href="/login">Ingresar</Link>
              </li>
            </ul>
          </nav>
          <nav className={styles.pieCol} aria-labelledby="pie-rubros">
            <h2 id="pie-rubros">Rubros</h2>
            <ul>
              {SEGMENTOS.map((seg) => (
                <li key={seg.slug}>
                  <Link href={`/para/${seg.slug}`}>{seg.nombre}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav className={styles.pieCol} aria-labelledby="pie-ayuda">
            <h2 id="pie-ayuda">Ayuda y legales</h2>
            <ul>
              <li>
                <a href={`mailto:${MAIL_SOPORTE}`}>Escribinos</a>
              </li>
              <li>
                <Link href="/legal/terminos">Términos</Link>
              </li>
              <li>
                <Link href="/legal/privacidad">Privacidad</Link>
              </li>
              <li>
                <Link href="/legal/seguridad">Seguridad</Link>
              </li>
            </ul>
          </nav>
        </div>
        <div className={`${styles.contenedor} ${styles.pieLegal}`}>
          <p>B&amp;T Software. Hecho en Argentina.</p>
          <p>Precios en pesos argentinos, finales por mes.</p>
        </div>
      </footer>

      <Movimiento />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
    </div>
  );
}
