import Link from 'next/link';
import { getUsuario } from '@/lib/auth';
import { RUBROS } from '@/lib/navegacion';
import { PLANES, puedeEntrarAlPanel } from '@/lib/planes';
import { TIPOS } from '@/lib/permisos';
import MobileNav from '@/components/landing/MobileNav';
import Reveal from '@/components/landing/Reveal';
import Counter from '@/components/landing/Counter';
import DemoIA from '@/components/landing/DemoIA';
import ThemeSwitch from '@/components/landing/ThemeSwitch';
import styles from './landing.module.css';

export const metadata = {
  title: 'B&T Manager · Turnos, caja y stock en un solo panel',
  description:
    'Agenda, cobros, deudas y stock en un panel. Tus clientes reservan solos desde un link, sin instalar nada. 7 días gratis.',
  openGraph: {
    title: 'B&T Manager · Turnos, caja y stock en un solo panel',
    description: 'El panel del negocio y las reservas online en el mismo lugar. 7 días gratis.',
    type: 'website',
    url: process.env.APP_URL || 'http://localhost:3000',
    siteName: 'B&T Manager',
    locale: 'es_AR',
  },
};

const NAV = [
  { label: 'El panel', href: '#panel' },
  { label: 'Rubros', href: '#rubros' },
  { label: 'IA', href: '#ia' },
  { label: 'Precios', href: '#precios' },
  { label: 'Preguntas', href: '#preguntas' },
];

const TURNOS = [
  { hora: '09:00', quien: 'Juan', serv: 'Corte', estado: 'ok' },
  { hora: '10:30', quien: 'Marta', serv: 'Color', estado: 'ok' },
  { hora: '12:00', quien: 'Lucas', serv: 'Barba', estado: 'pend' },
  { hora: '16:30', quien: 'Sofía', serv: 'Peinado', estado: 'ok' },
];

const FAQS = [
  {
    p: '¿Reemplaza a WhatsApp?',
    r: 'No. Lo complementa: la app te prepara el mensaje y vos lo mandás desde tu WhatsApp. Nunca escribe por vos.',
  },
  {
    p: '¿Mis clientes necesitan cuenta?',
    r: 'No. Reservan con nombre y teléfono desde tu link. La cuenta es opcional, para ver el historial.',
  },
  {
    p: '¿Qué pasa si dos reservan el mismo horario?',
    r: 'El sistema bloquea el horario apenas se confirma la primera reserva. La segunda ve el hueco ocupado.',
  },
  {
    p: '¿Puedo cambiar de plan o darme de baja?',
    r: 'Sí, cuando quieras y desde el panel. No hay permanencia ni penalidad.',
  },
];

export default async function LandingPage() {
  const usuario = await getUsuario();
  // La landing queda siempre accesible, incluso con sesión: desde el panel se
  // vuelve a ella y desde acá se entra al panel con un click.
  const destinoPanel = !usuario
    ? null
    : usuario.tipo === TIPOS.CLIENTE
      ? '/cuenta'
      : puedeEntrarAlPanel(usuario)
        ? '/dashboard'
        : '/plan';

  return (
    <div className={styles.page}>
      {/* Aplica el tema guardado antes del primer pintado: sin flash. */}
      <script
        dangerouslySetInnerHTML={{
          __html:
            "try{if(localStorage.getItem('bt-tema-landing')==='dark'){document.documentElement.setAttribute('data-landing-theme','dark')}}catch(e){}",
        }}
      />
      <a href="#contenido" className={styles.skip}>
        Saltar al contenido
      </a>

      <header className={styles.nav}>
        <div className={styles.navInner}>
          <Link href="/" className={styles.brand}>
            <span className={styles.brandMark}>B</span>
            <span className={styles.brandName}>B&amp;T Manager</span>
          </Link>

          <nav className={styles.links} aria-label="Principal">
            {NAV.map((l) => (
              <a key={l.href} href={l.href} className={styles.link}>
                {l.label}
              </a>
            ))}
          </nav>

          <div className={styles.navRight}>
            <div className={styles.actions}>
              {destinoPanel ? (
                <Link href={destinoPanel} className={styles.btn}>
                  Ir a mi panel
                </Link>
              ) : (
                <>
                  <Link href="/login" className={styles.btnQuiet}>
                    Ingresar
                  </Link>
                  <Link href="/registro" className={styles.btn}>
                    Probá gratis
                  </Link>
                </>
              )}
            </div>
            <ThemeSwitch />
          </div>

          <MobileNav links={NAV} />
        </div>
      </header>

      <main id="contenido">
        {/* ─── Hero ─── */}
        <section className={styles.hero}>
          <div className={styles.heroGrid}>
            <div className={styles.heroCopy}>
              <p className={styles.kicker}>Para barberías, estéticas, gimnasios y comercios</p>
              <h1 className={styles.title}>
                {'Tu negocio,'.split(' ').map((w, i) => (
                  <span key={w} style={{ '--i': i }} className={styles.word}>
                    {w}&nbsp;
                  </span>
                ))}
                <br />
                <span className={styles.word} style={{ '--i': 2 }}>
                  <em>ordenado.</em>
                </span>
              </h1>
              <p className={styles.sub}>
                Turnos, caja, deudas y stock en un solo panel. Tus clientes reservan solos desde un
                link.
              </p>

              <div className={styles.ctaRow}>
                <Link href="/registro" className={styles.btn}>
                  Probá 7 días gratis
                </Link>
                <Link href="/login?demo=1" className={styles.btnLink}>
                  Ver la demo <span aria-hidden="true">→</span>
                </Link>
              </div>

              <p className={styles.note}>Sin tarjeta · Nada que instalar · Asistente IA incluido</p>
            </div>

            <Reveal className={styles.panel} delay={0.1}>
              <div className={styles.panelTop}>
                <span className={styles.dot} aria-hidden="true" />
                <span className={styles.panelName}>Barbería Central</span>
                <span className={styles.hoy}>HOY</span>
              </div>

              <ul className={styles.rows}>
                {TURNOS.map((t) => (
                  <li key={t.hora} className={styles.row}>
                    <span className={styles.hora}>{t.hora}</span>
                    <span className={styles.quien}>{t.quien}</span>
                    <span className={styles.serv}>{t.serv}</span>
                    <span
                      className={t.estado === 'ok' ? styles.ok : styles.pend}
                      aria-label={t.estado === 'ok' ? 'Confirmado' : 'Pendiente'}
                    >
                      {t.estado === 'ok' ? '✓' : '·'}
                    </span>
                  </li>
                ))}
              </ul>

              <div className={styles.panelFoot}>
                <span>
                  <b>$42.300</b> hoy
                </span>
                <span>
                  <b>$8.500</b> fiado
                </span>
                <span className={styles.warn}>
                  <b>3</b> stock bajo
                </span>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ─── Marquee de rubros ─── */}
        <div className={styles.marquee} aria-hidden="true">
          <div className={styles.marqueeTrack}>
            {[...RUBROS, ...RUBROS].map((r, i) => (
              <span key={`${r.key}-${i}`} className={styles.marqueeItem}>
                {r.label}
                <i className={styles.marqueeDot} />
              </span>
            ))}
          </div>
        </div>

        {/* ─── Números ─── */}
        <section className={styles.proof} aria-label="En números">
          {[
            [11, 'rubros'],
            [0, 'para instalar'],
            [7, 'días gratis'],
            [3, 'pasos para reservar'],
          ].map(([n, label], i) => (
            <Reveal key={label} className={styles.proofItem} delay={i * 0.06}>
              <span className={styles.num}>
                <Counter value={n} />
              </span>
              <span className={styles.numLabel}>{label}</span>
            </Reveal>
          ))}
        </section>

        {/* ─── Antes / después ─── */}
        <section className={styles.compare} id="panel">
          <Reveal className={styles.col}>
            <h2 className={styles.colTitle}>Hoy, sin sistema</h2>
            <ul className={styles.colList}>
              <li>¿Tenés turno el jueves?</li>
              <li>Sí, a las 16</li>
              <li>¿Y el sábado?</li>
              <li>Lleno</li>
            </ul>
            <ul className={styles.colList}>
              <li>
                Juli <b>3.500</b> <span className={styles.ok}>✓</span>
              </li>
              <li>
                Marcos <b>2.000</b> <span className={styles.pend}>?</span>
              </li>
              <li>
                Ana <b>9.000</b> <span className={styles.pend}>?</span>
              </li>
            </ul>
            <p className={styles.colNote}>Se pierde</p>
          </Reveal>

          <Reveal className={styles.col} delay={0.12}>
            <h2 className={styles.colTitle}>Con B&amp;T</h2>
            <ul className={styles.colList}>
              {TURNOS.slice(0, 4).map((t) => (
                <li key={t.hora}>
                  <span className={styles.hora}>{t.hora}</span> {t.quien}{' '}
                  <span className={styles.serv}>{t.serv}</span>
                </li>
              ))}
            </ul>
            <ul className={styles.colList}>
              <li>
                Entró hoy <b>$42.300</b>
              </li>
              <li>
                Por cobrar <b>$8.500</b>
              </li>
              <li>
                Diferencia <b>$0</b>
              </li>
            </ul>
            <p className={styles.colNote}>Queda escrito</p>
          </Reveal>
        </section>

        {/* ─── Rubros ─── */}
        <section className={styles.rubros} id="rubros">
          <Reveal>
            <h2 className={styles.h2}>Un panel. Once rubros.</h2>
            <p className={styles.rubroLine}>{RUBROS.map((r) => r.label).join(' · ')}</p>
            <p className={styles.note}>Elegís el rubro y el panel se arma solo.</p>
          </Reveal>
        </section>

        {/* ─── Pasos ─── */}
        <section className={styles.steps}>
          <Reveal>
            <h2 className={styles.h2}>Reservar, en tres pasos.</h2>
          </Reveal>
          <div className={styles.stepsGrid}>
            {[
              ['01', 'Tu link', 'Lo pegás en Instagram o WhatsApp.'],
              ['02', 'Elige día y hora', 'Ve los horarios libres en el momento.'],
              ['03', 'Confirmado', 'Le llega el aviso antes del turno.'],
            ].map(([n, t, d], i) => (
              <Reveal key={n} className={styles.step} delay={i * 0.08}>
                <span className={styles.stepNum}>{n}</span>
                <h3 className={styles.stepTitle}>{t}</h3>
                <p className={styles.stepText}>{d}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ─── Asistente IA ─── */}
        <section className={styles.ai} id="ia">
          <div className={styles.aiGrid}>
            <Reveal>
              <span className={styles.aiTag}>Asistente IA</span>
              <h2 className={styles.h2}>Preguntale a tu negocio.</h2>
              <p className={styles.aiLead}>
                Lee tus turnos, tu caja y tu stock reales. Responde en segundos y, si propone un
                cambio, lo aprobás vos antes de que se aplique.
              </p>
              <p className={styles.note}>
                Incluido en los tres planes. 400, 1.000 o 2.500 consultas por mes.
              </p>
            </Reveal>

            <Reveal delay={0.1}>
              <DemoIA />
            </Reveal>
          </div>
        </section>

        {/* ─── Precios ─── */}
        <section className={styles.pricing} id="precios">
          <Reveal>
            <h2 className={styles.h2}>Precios</h2>
            <p className={styles.note}>7 días gratis, sin tarjeta. Después cancelás cuando quieras.</p>
          </Reveal>

          <div className={styles.plans}>
            {PLANES.map((p, i) => (
              <Reveal key={p.key} className={styles.plan} delay={i * 0.08}>
                <div className={styles.planTop}>
                  <h3 className={styles.planName}>{p.nombre}</h3>
                  {p.destacado && <span className={styles.badge}>Más elegido</span>}
                </div>
                <p className={styles.planPrice}>
                  {p.precio}
                  <span className={styles.planPer}> /mes</span>
                </p>
                <ul className={styles.planList}>
                  {p.features.slice(0, 3).map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
                <Link href="/registro" className={styles.planCta}>
                  Empezar →
                </Link>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ─── Preguntas ─── */}
        <section className={styles.faq} id="preguntas">
          <Reveal>
            <h2 className={styles.h2}>Preguntas</h2>
          </Reveal>
          <div className={styles.faqList}>
            {FAQS.map((f, i) => (
              <Reveal key={f.p} delay={i * 0.05}>
                <details className={styles.faqItem}>
                  <summary className={styles.faqQ}>{f.p}</summary>
                  <p className={styles.faqA}>{f.r}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ─── Cierre ─── */}
        <section className={styles.final}>
          <Reveal>
            <h2 className={styles.finalTitle}>¿Arrancamos?</h2>
            <div className={styles.ctaRow}>
              <Link href="/registro" className={styles.btn}>
                Probá 7 días gratis
              </Link>
              <Link href="/login?demo=1" className={styles.btnLink}>
                Ver la demo <span aria-hidden="true">→</span>
              </Link>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className={styles.footer}>
        <span className={styles.footerBrand}>B&amp;T Manager</span>
        <nav className={styles.footerLinks} aria-label="Legal">
          <Link href="/legal/terminos">Términos</Link>
          <Link href="/legal/privacidad">Privacidad</Link>
          <Link href="/legal/cookies">Cookies</Link>
          <Link href="/legal/seguridad">Seguridad</Link>
        </nav>
        <a href="mailto:soporte@ltmanager.com" className={styles.footerMail}>
          soporte@ltmanager.com
        </a>
      </footer>
    </div>
  );
}
