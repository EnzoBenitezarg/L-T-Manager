import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { getUsuario, getNegocioActivo } from '@/lib/auth';
import { TIPOS } from '@/lib/permisos';
import { puedeEntrarAlPanel } from '@/lib/planes';
import MobileNav from '@/components/landing/MobileNav';
import Icono from '@/components/ui/Icono';
import {
  SEGMENTOS,
  obtenerSegmento,
  segmentoRubros,
  segmentoModulos,
} from '@/lib/landingRubros';
import styles from '../../landing.module.css';
import para from './para.module.css';

// Landing por segmento (M4): un solo template con textos por rubro.
export const dynamicParams = false;

export function generateStaticParams() {
  return SEGMENTOS.map((s) => ({ rubro: s.slug }));
}

export async function generateMetadata({ params }) {
  const { rubro } = await params;
  const seg = obtenerSegmento(rubro);
  if (!seg) {
    return { title: 'B&T Manager', description: 'Software para pymes. Reservas, cobros y stock en un panel.' };
  }
  return {
    title: seg.meta.titulo,
    description: seg.meta.descripcion,
    openGraph: {
      title: seg.meta.titulo,
      description: seg.meta.descripcion,
      type: 'website',
      url: `${process.env.APP_URL || 'http://localhost:3000'}/para/${seg.slug}`,
      siteName: 'B&T Manager',
      locale: 'es_AR',
    },
    twitter: {
      card: 'summary_large_image',
      title: seg.meta.titulo,
      description: seg.meta.descripcion,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

const PARA_NAV = [
  { label: 'Inicio', href: '/' },
  { label: 'Ver la demo', href: '/login?demo=1' },
  { label: 'Reservar turno', href: '/reservar' },
];

export default async function PaginaRubro({ params }) {
  const usuario = await getUsuario();
  if (usuario) {
    if (usuario.tipo === TIPOS.CLIENTE) {
      redirect('/cuenta');
    }
    if (usuario.tipo === TIPOS.NEGOCIO && !puedeEntrarAlPanel(usuario)) {
      redirect('/plan');
    }
    const negocio = await getNegocioActivo();
    redirect(negocio ? '/dashboard' : '/home');
  }

  const { rubro } = await params;
  const seg = obtenerSegmento(rubro);
  if (!seg) notFound();

  const otros = SEGMENTOS.filter((s) => s.slug !== seg.slug);
  const rubros = segmentoRubros(seg);
  const modulos = segmentoModulos(seg);
  const etiquetasRubros = rubros.map((r) => r.label).join(' y ');

  const idx = seg.titulo.indexOf(seg.acento);
  const antes = idx > -1 ? seg.titulo.slice(0, idx) : seg.titulo;
  const despues = idx > -1 ? seg.titulo.slice(idx + seg.acento.length) : '';

  return (
    <div className={styles.page}>
      <a href="#contenido" className={styles.skip}>
        Saltar al contenido
      </a>

      {/* ─── Navegación ─── */}
      <header className={styles.topnav}>
        <Link href="/" className={styles.brand}>
          <span className={styles.brandMark}>L</span>
          <span className={styles.brandName}>B&T Manager</span>
        </Link>

        <nav className={styles.navLinks} aria-label="Principal">
          {PARA_NAV.map((l) => (
            <Link key={l.href} href={l.href} className={styles.navLink}>
              {l.label}
            </Link>
          ))}
        </nav>

        <div className={styles.topActions}>
          <Link href="/login" className={styles.btnGhost}>
            Ingresar
          </Link>
          <Link href="/registro" className={styles.btnPrimary}>
            Crear cuenta
          </Link>
        </div>

        <MobileNav links={PARA_NAV} />
      </header>

      <main id="contenido">
        {/* ─── Hero del segmento ─── */}
        <section className={styles.hero}>
          <div className={styles.heroInner}>
            <div className={styles.heroText}>
              <p className={styles.heroTag}>Software para {seg.nombre.toLowerCase()}</p>
              <h1 className={styles.heroTitle}>
                {antes}
                {idx > -1 && <span className={styles.heroAccent}>{seg.acento}</span>}
                {despues}
              </h1>
              <p className={styles.heroSub}>{seg.subtitulo}</p>

              <div className={styles.heroCtas}>
                <Link href="/registro" className={styles.btnPrimary}>
                  {seg.ctaTexto}
                </Link>
                <Link href="/login?demo=1" className={styles.btnText}>
                  Ver la demo <Icono nombre="arrowRight" size={16} />
                </Link>
              </div>

              <ul className={styles.trust}>
                <li>Creado para {etiquetasRubros.toLowerCase()}</li>
                <li>Todas las funciones en los 3 planes</li>
                <li>Nada que instalar</li>
              </ul>
            </div>

            <div className={styles.heroVisual}>
              <figure
                className={styles.panel}
                role="img"
                aria-label={`Panel de B&T Manager para ${seg.nombre.toLowerCase()} con lo que incluye tu plan`}
              >
                <div className={styles.panelBar}>
                  <span className={styles.panelDot} />
                  <span className={styles.panelTitle}>Panel para {seg.nombre}</span>
                  <span className={styles.panelHoy}>Hoy</span>
                </div>

                <div className={styles.panelBody}>
                  <div className={styles.bloque}>
                    <span className={styles.bloqueHead}>Incluido en tu plan</span>
                    <ul className={styles.chips}>
                      {seg.queOfrece.map((q) => (
                        <li key={q} className={styles.chip}>
                          {q}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className={styles.alertas}>
                    <span className={styles.alerta}>
                      <Icono nombre="check" size={14} /> {seg.queOfrece[0]}
                    </span>
                    <span className={styles.alerta}>
                      <Icono nombre="check" size={14} /> {seg.queOfrece[1]}
                    </span>
                  </div>
                </div>
              </figure>
              <p className={styles.panelNota}>Datos de muestra para mostrar el panel.</p>
            </div>
          </div>
        </section>

        {/* ─── Beneficios del segmento ─── */}
        <section className={styles.section}>
          <div className={styles.inner}>
            <header className={styles.sectionHead}>
              <p className={styles.eyebrow}>Para tu {seg.nombre.toLowerCase()}</p>
              <h2 className={styles.sectionTitle}>Tres cambios que se notan el primer día</h2>
              <p className={styles.sectionSub}>
                No cambia cómo trabajás: cambia dónde queda cada cosa.
              </p>
            </header>

            <ul className={para.beneficios}>
              {seg.beneficios.map((b) => (
                <li key={b.titulo} className={para.beneficio}>
                  <span className={para.beneficioIcono}>
                    <Icono nombre={b.icono} size={18} />
                  </span>
                  <h3 className={para.beneficioTitulo}>{b.titulo}</h3>
                  <p className={para.beneficioTexto}>{b.texto}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ─── Qué trae el plan ─── */}
        <section className={`${styles.section} ${styles.sectionAlt}`}>
          <div className={styles.inner}>
            <header className={styles.sectionHead}>
              <p className={styles.eyebrow}>Tu plan</p>
              <h2 className={styles.sectionTitle}>Lo que entra en tu {seg.nombre.toLowerCase()}</h2>
              <p className={styles.sectionSub}>
                Todo en una sola app y con la misma página de reservas para tus clientes.
              </p>
            </header>

            <div className={styles.diaGrid}>
              <ul className={styles.planList}>
                {seg.queOfrece.map((q) => (
                  <li key={q} className={styles.planItem}>
                    <Icono nombre="check" size={15} />
                    {q}
                  </li>
                ))}
              </ul>

              <aside className={styles.modulos}>
                <h3 className={styles.modulosTitle}>Módulos del panel</h3>
                <p className={styles.modulosText}>
                  El panel se arma solo para {seg.nombre.toLowerCase()}, sin que configures nada.
                </p>
                <ul className={styles.chips}>
                  {modulos.map((m) => (
                    <li key={m.key} className={styles.chip}>
                      {m.label}
                    </li>
                  ))}
                </ul>
                <p className={styles.modulosNota}>
                  Podés ocultar los módulos que no uses.
                </p>
              </aside>
            </div>
          </div>
        </section>

        {/* ─── Otros segmentos ─── */}
        <section className={styles.section}>
          <div className={styles.inner}>
            <header className={styles.sectionHead}>
              <p className={styles.eyebrow}>¿Otro rubro?</p>
              <h2 className={styles.sectionTitle}>Explorá las otras familias de rubros</h2>
            </header>

            <ul className={styles.rubros}>
              {otros.map((s) => (
                <li key={s.slug} className={styles.rubro}>
                  <Link href={`/para/${s.slug}`} className={para.rubroLink}>
                    <Icono nombre={s.icono} size={18} />
                    {s.nombre}
                  </Link>
                </li>
              ))}
            </ul>

            <p className={styles.rubroNota}>
              ¿No ves el tuyo? Escribinos a{' '}
              <a href="mailto:soporte@ltmanager.com">soporte@ltmanager.com</a> y lo revisamos.
            </p>
          </div>
        </section>

        {/* ─── CTA final ─── */}
        <section className={styles.ctaBand}>
          <div className={styles.ctaInner}>
            <h2 className={styles.ctaTitle}>
              Empezá hoy y probalo con tu {seg.nombre.toLowerCase()} real
            </h2>
            <p className={styles.ctaSub}>
              Creás la cuenta en un minuto, cargás un servicio y mandás tu link. Elegís el plan al
              entrar y podés cambiarlo o darlo de baja cuando quieras.
            </p>
            <div className={styles.ctaCtas}>
              <Link href="/registro" className={styles.btnPrimary}>
                {seg.ctaTexto}
              </Link>
              <Link href="/login?demo=1" className={styles.btnTextOnNavy}>
                Ver la demo primero <Icono nombre="arrowRight" size={16} />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* ─── Footer ─── */}
      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerBrand}>
            <Link href="/" className={styles.brand}>
              <span className={styles.brandMark}>L</span>
              <span className={styles.footerName}>B&T Manager</span>
            </Link>
            <p className={styles.footerText}>
              Un panel para ordenar tu negocio y una página para que tus clientes reserven solos.
            </p>
          </div>

          <nav className={styles.footerCols} aria-label="Pie de página">
            <div>
              <p className={styles.footerLabel}>Producto</p>
              <div className={styles.footerLinks}>
                <Link href="/#panel">El panel</Link>
                <Link href="/#rubros">Rubros</Link>
                <Link href="/#planes">Planes</Link>
                <Link href="/#preguntas">Preguntas</Link>
              </div>
            </div>
            <div>
              <p className={styles.footerLabel}>Para clientes</p>
              <div className={styles.footerLinks}>
                <Link href="/reservar">Reservar turno</Link>
                <Link href="/login">Mi cuenta</Link>
              </div>
            </div>
            <div>
              <p className={styles.footerLabel}>Contacto y legales</p>
              <div className={styles.footerLinks}>
                <a href="mailto:soporte@ltmanager.com">soporte@ltmanager.com</a>
                <Link href="/legal/privacidad">Privacidad</Link>
                <Link href="/legal/terminos">Términos</Link>
                <Link href="/legal/cookies">Cookies</Link>
                <Link href="/legal/seguridad">Seguridad</Link>
              </div>
            </div>
          </nav>
        </div>

        <div className={styles.footerBottom}>
          <span>© {new Date().getFullYear()} B&T Manager</span>
          <span>Hecho para negocios chicos de Argentina.</span>
        </div>
      </footer>
    </div>
  );
}