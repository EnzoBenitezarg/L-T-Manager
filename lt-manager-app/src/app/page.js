import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getUsuario, getNegocioActivo } from '@/lib/auth';
import { RUBROS, MODULOS } from '@/lib/navegacion';
import { PLANES, puedeEntrarAlPanel } from '@/lib/planes';
import { TIPOS } from '@/lib/permisos';
import MobileNav from '@/components/landing/MobileNav';
import Icono from '@/components/ui/Icono';
import styles from './landing.module.css';

export const metadata = {
  title: 'L&T Agendas · Ordená turnos, cobros y stock de tu negocio',
  description:
    'Tus clientes reservan online desde un link y vos ves agenda, caja, deudores y stock en un panel simple. Probalo con la demo.',
  openGraph: {
    title: 'L&T Agendas · Ordená turnos, cobros y stock de tu negocio',
    description:
      'Tus clientes reservan solos y tu negocio queda ordenado en un panel simple. Desde $17.900 por mes.',
    type: 'website',
    url: process.env.APP_URL || 'http://localhost:3000',
    siteName: 'L&T Agendas',
    locale: 'es_AR',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'L&T Agendas · Ordená turnos, cobros y stock de tu negocio',
    description: 'Ordená turnos, cobros y stock en un solo panel. Desde $17.900 por mes.',
  },
  robots: {
    index: true,
    follow: true,
  },
};

const NAV_LINKS = [
  { label: 'El panel', href: '#panel' },
  { label: 'Rubros', href: '#rubros' },
  { label: 'Planes', href: '#planes' },
  { label: 'Reservar turno', href: '/reservar' },
];

// Módulos que se muestran como chips (dejamos afuera los de navegación pura).// Módulos que se muestran como chips (dejamos afuera los de navegación pura).
const MODULOS_CHIP = MODULOS.filter((m) => !['dashboard', 'configuracion'].includes(m.key));

// Un día de trabajo, para mostrar el panel en contexto en vez de una grilla.
const DIA = [
  {
    hora: '08:30',
    titulo: 'Abrís y ya ves cómo viene el día',
    texto:
      'Entrás al panel y tenés los turnos de hoy, quién dejó seña y qué producto está por agotarse. Sin abrir el cuaderno.',
  },
  {
    hora: '11:00',
    titulo: 'Cobrás sin cortar la atención',
    texto:
      'Registrás el pago completo, una seña o una propina en dos toques. Queda en la caja del día, sin cuentas aparte.',
  },
  {
    hora: '16:30',
    titulo: 'Los turnos entran solos',
    texto:
      'Tus clientes reservan desde tu link y el turno aparece en la agenda. Dejás de contestar "¿tenés lugar?" todo el día.',
  },
  {
    hora: '21:00',
    titulo: 'Cerrás la caja y ves el día cerrado',
    texto:
      'Cuánto entró, cuánto salió y qué quedó. El resumen del día se arma solo, no lo hacés vos.',
  },
];

const PASOS_CLIENTE = [
  {
    titulo: 'Elegís negocio y servicio',
    texto: 'Buscás el negocio, mirás los servicios que ofrece y elegís el que querés.',
  },
  {
    titulo: 'Elegís día y hora',
    texto: 'Ves la disponibilidad en tiempo real y reservás el horario que te queda cómodo.',
  },
  {
    titulo: 'Confirmás y listo',
    texto: 'El turno queda confirmado y te llega un recordatorio antes de ir.',
  },
];

// Comparativa honesta: hoy la app solo limita la cantidad de negocios.
const COMPARATIVA = [
  { label: 'Precio', values: PLANES.map((p) => `${p.precio}${p.periodo}`) },
  { label: 'Negocios que manejás', values: ['1', '3', '100'] },
  { label: 'Módulos de la app', values: ['Todos', 'Todos', 'Todos'] },
  { label: 'Reservas online para tus clientes', check: true },
  { label: 'Asistente IA', check: true },
  { label: 'Equipo con roles y permisos', check: true },
  { label: 'Cambiás o cancelás cuando quieras', check: true },
];

const FAQS = [
  {
    pregunta: '¿Qué es L&T Agendas?',
    respuesta:
      'Es un panel para el negocio y una página de reservas para tus clientes. De tu lado ordena turnos, clientes, cobros, caja y stock. Del lado del cliente, reserva sola desde un link en segundos.',
  },
  {
    pregunta: '¿Mis clientes tienen que crear una cuenta?',
    respuesta:
      'No. Para reservar solo dejan nombre y teléfono. Quien quiera puede crear una cuenta para ver el historial de sus turnos, pero es opcional.',
  },
  {
    pregunta: '¿Reemplaza a WhatsApp?',
    respuesta:
      'No, lo complementa. Seguís hablando con tus clientes por WhatsApp; L&T Agendas ordena lo que pasa detrás: quién viene, quién te debe y qué entró en la caja.',
  },
  {
    pregunta: '¿Cuánto cuesta?',
    respuesta:
      'El plan Básico sale $17.900 por mes y maneja 1 negocio. Si tenés dos o tres locales, Pyme sale $34.900 (hasta 3) y Empresa $74.900 (hasta 100). Los tres traen las mismas funciones: cambia la cantidad de negocios. Podés cambiarlo o darlo de baja cuando quieras.',
  },
  {
    pregunta: '¿Hay prueba gratis?',
    respuesta:
      'No hay período de prueba, pero podés entrar a la demo sin crear cuenta y tocar el panel con datos de ejemplo. Cuando estés decidido, elegís un plan desde $17.900 por mes.',
  },
  {
    pregunta: '¿Necesito instalar algo?',
    respuesta:
      'No. Es una app web: la abrís desde el navegador del celular o de la computadora y todo queda guardado en la nube. Tus clientes tampoco bajan nada para reservar.',
  },
];

function StatPanel({ icono, valor, label }) {
  return (
    <div className={styles.stat}>
      <span className={styles.statIcon}>
        <Icono nombre={icono} size={14} />
      </span>
      <span className={styles.statVal}>{valor}</span>
      <span className={styles.statLabel}>{label}</span>
    </div>
  );
}

function Turno({ hora, quien, servicio, estado }) {
  const confirmado = estado === 'Confirmado';
  return (
    <li className={styles.turno}>
      <span className={styles.turnoHora}>{hora}</span>
      <span className={styles.turnoInfo}>
        <b>{quien}</b> · {servicio}
      </span>
      <span className={`${styles.pillEstado} ${confirmado ? styles.pillOk : styles.pillPend}`}>
        {estado}
      </span>
    </li>
  );
}

export default async function LandingPage() {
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

  return (
    <div className={styles.page}>
      <a href="#contenido" className={styles.skip}>
        Saltar al contenido
      </a>

      {/* ─── Navegación ─── */}
      <header className={styles.topnav}>
        <Link href="/" className={styles.brand}>
          <span className={styles.brandMark}>L</span>
          <span className={styles.brandName}>L&T Agendas</span>
        </Link>

        <nav className={styles.navLinks} aria-label="Principal">
          {NAV_LINKS.map((l) => (
            <a key={l.href} href={l.href} className={styles.navLink}>
              {l.label}
            </a>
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

        <MobileNav links={NAV_LINKS} />
      </header>

      <main id="contenido">
        {/* ─── Hero ─── */}
        <section className={styles.hero}>
          <div className={styles.heroInner}>
            <div className={styles.heroText}>
              <p className={styles.heroTag}>Software para negocios chicos</p>
              <h1 className={styles.heroTitle}>
                Turnos, cobros y stock en orden.{' '}
                <span className={styles.heroAccent}>Sin salir de WhatsApp.</span>
              </h1>
              <p className={styles.heroSub}>
                Tus clientes reservan solos desde un link y a vos te queda todo en un lugar: la
                agenda del día, quién te debe, la caja y lo que se está por agotar. L&T Agendas
                ordena lo que pasa detrás del mostrador.
              </p>

              <div className={styles.heroCtas}>
                <Link href="/registro" className={styles.btnPrimary}>
                  Crear cuenta
                </Link>
                <Link href="/login?demo=1" className={styles.btnText}>
                  Ver la demo <Icono nombre="arrowRight" size={16} />
                </Link>
              </div>

              <ul className={styles.trust}>
                <li>11 rubros</li>
                <li>Todas las funciones en los 3 planes</li>
                <li>Nada que instalar</li>
              </ul>
            </div>

            <div className={styles.heroVisual}>
              <figure
                className={styles.panel}
                role="img"
                aria-label="Panel de L&T Agendas con los turnos del día, lo cobrado y las alertas de stock"
              >
                <div className={styles.panelBar}>
                  <span className={styles.panelDot} />
                  <span className={styles.panelTitle}>Panel de ejemplo</span>
                  <span className={styles.panelHoy}>Hoy</span>
                </div>

                <div className={styles.panelBody}>
                  <div className={styles.stats}>
                    <StatPanel icono="calendarRange" valor="8" label="Turnos hoy" />
                    <StatPanel icono="cash" valor="$42.300" label="Cobrado hoy" />
                    <StatPanel icono="users" valor="128" label="Clientes" />
                  </div>

                  <div className={styles.bloque}>
                    <span className={styles.bloqueHead}>Agenda de hoy</span>
                    <ul className={styles.turnos}>
                      <Turno hora="09:00" quien="Juan P." servicio="Corte" estado="Confirmado" />
                      <Turno hora="10:30" quien="Marta G." servicio="Color" estado="Confirmado" />
                      <Turno
                        hora="12:00"
                        quien="Lucas R."
                        servicio="Corte y barba"
                        estado="Pendiente"
                      />
                      <Turno hora="16:30" quien="Sofía T." servicio="Peinado" estado="Confirmado" />
                    </ul>
                  </div>

                  <div className={styles.alertas}>
                    <span className={styles.alerta}>
                      <Icono nombre="alert" size={14} /> 2 clientes deben seña
                    </span>
                    <span className={styles.alerta}>
                      <Icono nombre="package" size={14} /> 3 productos con stock bajo
                    </span>
                  </div>
                </div>
              </figure>
              <p className={styles.panelNota}>Datos de muestra para mostrar el panel.</p>
            </div>
          </div>
        </section>

        {/* ─── El panel: un día de trabajo ─── */}
        <section id="panel" className={styles.section}>
          <div className={styles.inner}>
            <header className={styles.sectionHead}>
              <p className={styles.eyebrow}>El panel</p>
              <h2 className={styles.sectionTitle}>Un día de trabajo, ordenado de punta a punta</h2>
              <p className={styles.sectionSub}>
                No cambia cómo trabajás: cambia dónde queda cada cosa. Así se ve un día normal con
                L&T Agendas.
              </p>
            </header>

            <div className={styles.diaGrid}>
              <ol className={styles.dia}>
                {DIA.map((d) => (
                  <li key={d.hora} className={styles.diaItem}>
                    <span className={styles.diaHora}>{d.hora}</span>
                    <h3 className={styles.diaTitle}>{d.titulo}</h3>
                    <p className={styles.diaText}>{d.texto}</p>
                  </li>
                ))}
              </ol>

              <aside className={styles.modulos}>
                <h3 className={styles.modulosTitle}>Todo lo que trae el panel</h3>
                <p className={styles.modulosText}>
                  Un módulo por cada cosa que hoy resolvés con cuaderno, planilla o memoria.
                </p>
                <ul className={styles.chips}>
                  {MODULOS_CHIP.map((m) => (
                    <li key={m.key} className={styles.chip}>
                      {m.label}
                    </li>
                  ))}
                </ul>
                <p className={styles.modulosNota}>
                  El panel adapta la barra y los módulos al rubro que elegís.
                </p>
              </aside>
            </div>
          </div>
        </section>

        {/* ─── Rubros ─── */}
        <section id="rubros" className={`${styles.section} ${styles.sectionAlt}`}>
          <div className={styles.inner}>
            <header className={styles.sectionHead}>
              <p className={styles.eyebrow}>Rubros</p>
              <h2 className={styles.sectionTitle}>Armado para el rubro de tu negocio</h2>
              <p className={styles.sectionSub}>
                Elegís el rubro y el panel acomoda la barra, los módulos y el flujo de venta. Vos no
                configurás nada.
              </p>
            </header>

            <ul className={styles.rubros}>
              {RUBROS.map((r) => (
                <li key={r.key} className={styles.rubro}>
                  <Icono nombre={r.icono ?? 'store'} size={18} />
                  {r.label}
                </li>
              ))}
            </ul>

            <p className={styles.rubroNota}>
              ¿No ves el tuyo? Escribinos a{' '}
              <a href="mailto:soporte@ltmanager.com">soporte@ltmanager.com</a> y lo revisamos.
            </p>
          </div>
        </section>

        {/* ─── Para clientes ─── */}
        <section id="clientes" className={styles.band}>
          <div className={styles.inner}>
            <header className={styles.bandHead}>
              <p className={styles.eyebrow}>Para tus clientes</p>
              <h2 className={styles.bandTitle}>Del link al turno, en tres pasos</h2>
              <p className={styles.bandSub}>
                Sin descargar nada y sin crear cuenta. Reservan desde el celular en menos de un
                minuto.
              </p>
            </header>

            <ol className={styles.pasos}>
              {PASOS_CLIENTE.map((p, i) => (
                <li key={p.titulo} className={styles.paso}>
                  <span className={styles.pasoNum}>{i + 1}</span>
                  <h3 className={styles.pasoTitle}>{p.titulo}</h3>
                  <p className={styles.pasoText}>{p.texto}</p>
                </li>
              ))}
            </ol>

            <Link href="/reservar" className={styles.btnGhost}>
              Buscar negocio para reservar
            </Link>
          </div>
        </section>

        {/* ─── Planes ─── */}
        <section id="planes" className={styles.section}>
          <div className={styles.inner}>
            <header className={styles.sectionHead}>
              <p className={styles.eyebrow}>Planes</p>
              <h2 className={styles.sectionTitle}>Un plan, todos los módulos</h2>
              <p className={styles.sectionSub}>
                No hay funciones bloqueadas: todos los planes traen la app completa. Pagás por
                cuántos negocios manejás.
              </p>
            </header>

            <div className={styles.planes}>
              {PLANES.map((p) => (
                <div
                  key={p.key}
                  className={`${styles.plan} ${p.destacado ? styles.planDestacado : ''}`}
                >
                  <span className={styles.planNombre}>{p.nombre}</span>
                  <span className={styles.planPrecio}>
                    {p.precio} <span className={styles.planPeriodo}>{p.periodo}</span>
                  </span>
                  <p className={styles.planTagline}>{p.tagline}</p>
                  <ul className={styles.planList}>
                    {p.features.map((f) => (
                      <li key={f} className={styles.planItem}>
                        <Icono nombre="check" size={15} />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/registro"
                    className={p.destacado ? styles.planCtaDestacado : styles.planCta}
                  >
                            Elegir {p.nombre}
                  </Link>
                </div>
              ))}
            </div>

            <div className={styles.compare}>
              <h3 className={styles.compareTitulo}>Compará los planes</h3>
              <p className={styles.compareHint}>Deslizá para ver los tres →</p>
              <div className={styles.compareScroll}>
                <table className={styles.tabla}>
                  <caption className={styles.tablaCaption}>
                    Qué incluye cada plan de L&T Agendas
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Qué incluye</th>
                      {PLANES.map((p) => (
                        <th key={p.key} scope="col">
                          {p.nombre}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {COMPARATIVA.map((fila) => (
                      <tr key={fila.label}>
                        <th scope="row">{fila.label}</th>
                        {fila.values
                          ? fila.values.map((v, i) => (
                              <td key={i} className={styles.tablaValor}>
                                {v}
                              </td>
                            ))
                          : PLANES.map((p) => (
                              <td key={p.key} className={styles.tablaCheck}>
                                <Icono nombre="check" size={16} />
                                <span className={styles.srOnly}>Incluido</span>
                              </td>
                            ))}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td />
                      {PLANES.map((p) => (
                        <td key={p.key}>
                          <Link href="/registro" className={styles.tablaCta}>
                    Elegir {p.nombre}
                          </Link>
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p className={styles.compareNota}>
                Si te quedás corto de negocios, cambiás de plan y seguís con los mismos datos.
                Cancelás cuando quieras.
              </p>
            </div>
          </div>
        </section>

        {/* ─── Preguntas ─── */}
        <section id="preguntas" className={`${styles.section} ${styles.sectionAlt}`}>
          <div className={styles.inner}>
            <header className={styles.sectionHead}>
              <p className={styles.eyebrow}>Preguntas frecuentes</p>
              <h2 className={styles.sectionTitle}>Lo que siempre nos preguntan</h2>
            </header>

            <div className={styles.faqs}>
              {FAQS.map((f) => (
                <details key={f.pregunta} className={styles.faq}>
                  <summary className={styles.faqPregunta}>{f.pregunta}</summary>
                  <p className={styles.faqRespuesta}>{f.respuesta}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ─── CTA final ─── */}
        <section className={styles.ctaBand}>
          <div className={styles.ctaInner}>
            <h2 className={styles.ctaTitle}>Empezá hoy y probalo con tu negocio real</h2>
            <p className={styles.ctaSub}>
              Creás la cuenta en un minuto, cargás un servicio y mandás tu link. Elegís el plan al
              entrar y podés cambiarlo o darlo de baja cuando quieras.
            </p>
            <div className={styles.ctaCtas}>
              <Link href="/registro" className={styles.btnPrimary}>
                Crear cuenta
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
            <span className={styles.brandMark}>L</span>
            <span className={styles.footerName}>L&T Agendas</span>
            <p className={styles.footerText}>
              Un panel para ordenar tu negocio y una página para que tus clientes reserven solos.
            </p>
          </div>

          <nav className={styles.footerCols} aria-label="Pie de página">
            <div>
              <p className={styles.footerLabel}>Producto</p>
              <div className={styles.footerLinks}>
                <a href="#panel">El panel</a>
                <a href="#rubros">Rubros</a>
                <a href="#planes">Planes</a>
                <a href="#preguntas">Preguntas</a>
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
          <span>© {new Date().getFullYear()} L&T Agendas</span>
          <span>Hecho para negocios chicos de Argentina.</span>
        </div>
      </footer>
    </div>
  );
}
