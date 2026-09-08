import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getUsuario, getNegocioActivo } from '@/lib/auth';
import { RUBROS, RUBRO_DESC, MODULOS } from '@/lib/navegacion';
import { TIPOS } from '@/lib/permisos';
import MobileNav from '@/components/landing/MobileNav';
import Icono from '@/components/ui/Icono';
import styles from './landing.module.css';

export const metadata = {
  title: 'L&T Agendas — Reservá turnos y gestioná tu negocio',
  description:
    'Una sola app para clientes y negocios: reservás online en segundos y, al mismo tiempo, tu negocio queda ordenado con turnos, clientes, cobros y stock.',
};

const NAV_LINKS = [
  { label: 'Para clientes', href: '#clientes' },
  { label: 'Para negocios', href: '#funciones' },
  { label: 'Rubros', href: '#rubros' },
  { label: 'Planes', href: '#planes' },
  { label: 'Reservar', href: '/reservar' },
];

const RUBRO_ICONOS = {
  BARBERIA: 'scissors',
  ESTETICA: 'sparkles',
  GIMNASIO: 'dumbbell',
  COMERCIO: 'store',
  ALMACEN: 'basket',
  CARNICERIA: 'drumstick',
  VERDULERIA: 'carrot',
  FERRETERIA: 'wrench',
  FARMACIA: 'pill',
  RESTAURANTE: 'utensils',
  LAVANDERIA: 'shirt',
};

const MODULO_DESC = {
  dashboard: 'Métricas en vivo, próximos turnos y alertas de deudas y stock.',
  ia: 'Asistente IA que responde dudas de tu negocio al instante.',
  turnos: 'Agenda por día, semana y profesional, con bloqueos y recurrentes.',
  clientes: 'Ficha con historial, etiquetas, cumpleaños e importación desde WhatsApp.',
  servicios: 'Precios, duraciones y combos listos para cobrar.',
  productos: 'Inventario con stock mínimo y alertas de reposición.',
  cobros: 'Cobro rápido, propinas, descuentos y seguimiento de deudores.',
  ventas: 'Vendé servicios o productos en un clic, con caja diaria.',
  gastos: 'Egresos ordenados y control de tu caja todos los días.',
  reportes: 'Ingresos, egresos y comisiones por profesional.',
  mensajes: 'Difusión y recordatorios con enlaces de WhatsApp listos.',
  configuracion: 'Rubro, horarios, equipo con roles y permisos.',
};

const BENEFICIOS_CLIENTE = [
  'Sin llamadas ni cadenas de mensajes',
  'Confirmación al instante',
  'Recordatorio antes de tu turno',
  'Cancelá o reprogramá vos mismo',
  'Gratis para vos',
];

const PASOS_CLIENTE = [
  {
    emoji: '🏪',
    titulo: 'Elegí negocio y servicio',
    texto: 'Buscá el negocio que te quede bien y el servicio que necesitás.',
  },
  {
    emoji: '📅',
    titulo: 'Elegí día y hora',
    texto: 'Miralo en tiempo real y elegí el horario que más te convenga.',
  },
  {
    emoji: '✅',
    titulo: 'Confirmá y listo',
    texto: 'Tu turno queda confirmado y te llega un recordatorio antes de ir.',
  },
];

const PASOS_NEGOCIO = [
  {
    emoji: '🏗️',
    titulo: 'Configurá tu negocio',
    texto: 'Elegí tu rubro, horarios, servicios o productos y sumá a tu equipo con roles.',
  },
  {
    emoji: '👥',
    titulo: 'Cargá tus clientes',
    texto: 'Importá desde WhatsApp o a mano. Cada cliente con su historial y deudas.',
  },
  {
    emoji: '✅',
    titulo: 'Ordená el día a día',
    texto: 'Agendá turnos, cobrá, controlá tu caja y mirá reportes sin perderte nada.',
  },
];

const PLANES = [
  {
    key: 'STARTER',
    nombre: 'Starter',
    precio: 'Gratis',
    periodo: 'para siempre',
    tagline: 'Para arrancar a ordenar tu negocio',
    features: [
      '1 negocio',
      'Clientes y agenda de turnos',
      'Cobros y estado de cuenta',
      'Panel con métricas',
    ],
    destacado: false,
  },
  {
    key: 'PYME',
    nombre: 'PYME',
    precio: '$9.990',
    periodo: '/mes',
    tagline: 'Para negocios que ya venden todos los días',
    features: [
      'Hasta 3 negocios',
      'Todo lo del plan Starter',
      'Productos, stock y ventas',
      'Gastos, caja y reportes',
      'Equipo hasta 5 personas',
      'Difusión por WhatsApp',
    ],
    destacado: true,
  },
  {
    key: 'EMPRESA',
    nombre: 'Empresa',
    precio: '$19.990',
    periodo: '/mes',
    tagline: 'Para equipos que manejan mucho volumen',
    features: [
      'Negocios ilimitados',
      'Todo lo del plan PYME',
      'Comisiones por empleado',
      'Deudas y cuenta corriente',
      'Promos y gift cards',
      'Asistente IA incluido',
    ],
    destacado: false,
  },
];

export default async function LandingPage() {
  const usuario = await getUsuario();
  if (usuario) {
    if (usuario.tipo === TIPOS.CLIENTE) {
      redirect('/cuenta');
    }
    if (usuario.tipo === TIPOS.NEGOCIO && !usuario.planConfirmado) {
      redirect('/plan');
    }
    const negocio = await getNegocioActivo();
    redirect(negocio ? '/dashboard' : '/home');
  }

  return (
    <div className={styles.page}>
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

      {/* ─── Hero ─── */}
      <section className={styles.hero}>
        <div className={`${styles.blob} ${styles.blobA}`} aria-hidden="true" />
        <div className={`${styles.blob} ${styles.blobB}`} aria-hidden="true" />

        <div className={styles.heroInner}>
          <div className={styles.heroText}>
            <span className={styles.badge}><Icono nombre="sparkles" size={15} /> Clientes y negocios, en una sola app</span>
            <h1 className={styles.heroTitle}>
              Reservá turnos y <span className={styles.heroTitleHigh}>gestioná tu negocio</span> sin
              vueltas
            </h1>
            <p className={styles.heroSub}>
              De un lado, tus clientes reservan online en segundos. Del otro, tu negocio queda
              ordenado con turnos, cobros y stock. Toda la gestión detrás de tu WhatsApp.
            </p>

            <div className={styles.heroCtas}>
              <div className={styles.ctaGroup}>
                <Link href="/reservar" className={styles.btnBigGhost}>
                  Reservar turno
                </Link>
                <span className={styles.ctaTag}>Para clientes · gratis</span>
              </div>
              <div className={styles.ctaGroup}>
                <Link href="/registro" className={styles.btnBig}>
                  Crear mi negocio
                </Link>
                <span className={styles.ctaTag}>Para negocios · L&T Manager</span>
              </div>
            </div>

            <div className={styles.trust}>
              <span>📅 Reservas online</span>
              <span>🔔 Recordatorios</span>
              <span>🏪 11 rubros</span>
              <span>📱 Mobile-first</span>
            </div>
          </div>

          <div className={styles.heroVisual} aria-hidden="true">
            <div className={styles.mockup}>
              <div className={styles.mockupBar}>
                <span className={styles.mockupDot} />
                <span className={styles.mockupDot} />
                <span className={styles.mockupDot} />
                <span className={styles.mockupTitle}>L&T Agendas · Barbería Demo</span>
              </div>
              <div className={styles.mockupBody}>
                <div className={styles.mockupCard}>
                  <div className={styles.mockupLabel}>Tu reserva</div>
                  <div className={styles.mockupValue}>16:30</div>
                  <div className={styles.mockupSub}>Corte + barba · Juan</div>
                </div>
                <div className={styles.mockupCard}>
                  <div className={styles.mockupLabel}>Recordatorio</div>
                  <div className={styles.mockupValue}>Este turno</div>
                  <div className={styles.mockupSub}>Confirmado ✓</div>
                </div>
                <div className={`${styles.mockupCard} ${styles.mockupCardWide}`}>
                  <div className={styles.mockupLabel}>Panel del negocio</div>
                  <div className={styles.mockupValue}>8 turnos hoy · $42.300</div>
                </div>
              </div>
            </div>

            <div className={`${styles.floating} ${styles.float1}`}>
              <span className={styles.floatEmoji}><Icono nombre="check" size={17} /></span>
              Turno confirmado
            </div>
            <div className={`${styles.floating} ${styles.float2}`}>
              <span className={styles.floatEmoji}><Icono nombre="bell" size={17} /></span>
              Recordatorio 24hs antes
            </div>
            <div className={`${styles.floating} ${styles.float3}`}>
              <span className={styles.floatEmoji}><Icono nombre="users" size={17} /></span>
              Cliente nuevo
            </div>
            <div className={`${styles.floating} ${styles.float4}`}>
              <span className={styles.floatEmoji}><Icono nombre="trendingUp" size={17} /></span>
              Caja actualizada
            </div>
          </div>
        </div>
      </section>

      {/* ─── Dos lados, una sola app ─── */}
      <section id="dual" className={styles.section}>
        <div className={styles.sectionHead}>
          <span className={styles.eyebrow}>Una sola app</span>
          <h2 className={styles.sectionTitle}>
            Dos lados, <span className={styles.sectionTitleAccent}>una sola app</span>
          </h2>
          <p className={styles.sectionSub}>
            Sin apps raras ni pasos de más: cada uno entra donde le corresponde y todo se conecta
            solo.
          </p>
        </div>

        <div className={styles.dual}>
          <div className={`${styles.dualCard} ${styles.dualCliente}`}>
            <span className={styles.dualEmoji}>🧾</span>
            <span className={styles.dualTag}>Para clientes</span>
            <h3 className={styles.dualTitle}>Reservá y confirmá tu turno</h3>
            <ul className={styles.dualList}>
              <li>Elegí día y hora online, sin llamar.</li>
              <li>Confirmá o cancelá desde el link o tu cuenta.</li>
              <li>Recibís un recordatorio antes de tu turno.</li>
              <li>Guardás el historial de tus visitas.</li>
            </ul>
            <Link href="/reservar" className={styles.dualCta}>
              Reservar turno →
            </Link>
          </div>

          <div className={`${styles.dualCard} ${styles.dualNegocio}`}>
            <span className={styles.dualEmoji}>🏪</span>
            <span className={styles.dualTag}>Para negocios · L&T Manager</span>
            <h3 className={styles.dualTitle}>Ordená tu negocio por dentro</h3>
            <ul className={styles.dualList}>
              <li>Agenda por día, semana y profesional.</li>
              <li>Clientes con ficha e historial completo.</li>
              <li>Cobros, caja, gastos y control de stock.</li>
              <li>Reportes y comisiones de tu equipo.</li>
            </ul>
            <Link href="/registro" className={styles.dualCta}>
              Crear mi negocio →
            </Link>
          </div>
        </div>
      </section>

      {/* ─── Para clientes: reservar en 3 pasos ─── */}
      <section id="clientes" className={`${styles.section} ${styles.sectionAlt}`}>
        <div className={styles.sectionHead}>
          <span className={styles.eyebrow}>Para clientes</span>
          <h2 className={styles.sectionTitle}>
            Tu turno en <span className={styles.sectionTitleAccent}>3 pasos</span>
          </h2>
          <p className={styles.sectionSub}>
            Sin cuenta, sin llamadas y sin esperas. Elegís, confirmás y listo.
          </p>
        </div>

        <div className={styles.pasos}>
          {PASOS_CLIENTE.map((p, i) => (
            <div key={p.titulo} className={styles.paso}>
              <span className={styles.pasoNum}>{i + 1}</span>
              <span className={styles.pasoEmoji}>{p.emoji}</span>
              <h3 className={styles.pasoTitle}>{p.titulo}</h3>
              <p className={styles.pasoText}>{p.texto}</p>
            </div>
          ))}
        </div>

        <div className={styles.benefits}>
          {BENEFICIOS_CLIENTE.map((b) => (
            <span key={b} className={styles.benefit}>
              ✓ {b}
            </span>
          ))}
        </div>

        <div className={styles.clienteCta}>
          <Link href="/reservar" className={styles.btnBigGhost}>
            Buscar negocio para reservar
          </Link>
        </div>
      </section>

      {/* ─── Barra de rubros ─── */}
      <section className={styles.rubrosStrip} aria-label="Rubros disponibles">
        {RUBROS.map((r) => (
          <a key={r.key} href="#rubros" className={styles.stripChip}>
            <span><Icono nombre={RUBRO_ICONOS[r.key] ?? 'store'} size={16} /></span>
            {r.label}
          </a>
        ))}
      </section>

      {/* ─── Para negocios: funciones ─── */}
      <section id="funciones" className={styles.section}>
        <div className={styles.sectionHead}>
          <span className={styles.eyebrow}>Para negocios · L&T Manager</span>
          <h2 className={styles.sectionTitle}>
            Todo lo que tu negocio necesita,
            <br />
            <span className={styles.sectionTitleAccent}>en un solo panel</span>
          </h2>
          <p className={styles.sectionSub}>
            De la agenda al cierre de caja: cada módulo resuelve una parte del día sin que tengas que
            escribir nada dos veces.
          </p>
        </div>

        <div className={styles.grid}>
          {MODULOS.map((m) => (
            <div key={m.key} className={styles.feature}>
              <span className={styles.featureIcon}>
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                  <path strokeLinecap="round" strokeLinejoin="round" d={m.icon} />
                </svg>
              </span>
              <h3 className={styles.featureTitle}>{m.label}</h3>
              <p className={styles.featureText}>{MODULO_DESC[m.key]}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Rubros ─── */}
      <section id="rubros" className={`${styles.section} ${styles.sectionAlt}`}>
        <div className={styles.sectionHead}>
          <span className={styles.eyebrow}>Rubros</span>
          <h2 className={styles.sectionTitle}>
            Hecho a medida para el <span className={styles.sectionTitleAccent}>rubro de tu negocio</span>
          </h2>
          <p className={styles.sectionSub}>
            Elegí tu rubro y la plataforma adapta la barra lateral, los módulos y el flujo de venta.
          </p>
        </div>

        <div className={styles.rubrosGrid}>
          {RUBROS.map((r) => (
            <div key={r.key} className={styles.rubroCard}>
              <span className={styles.rubroEmoji}>{r.emoji}</span>
              <div>
                <div className={styles.rubroLabel}>{r.label}</div>
                <div className={styles.rubroDesc}>{RUBRO_DESC[r.key]}</div>
              </div>
            </div>
          ))}
          <a href="/registro" className={styles.rubroCardLink}>
            <span className={styles.rubroEmoji}><Icono nombre="sparkles" size={24} /></span>
            ¿Otro rubro? Escribinos
          </a>
        </div>
      </section>

      {/* ─── Para negocios: cómo funciona ─── */}
      <section className={`${styles.section} ${styles.sectionGrad}`}>
        <div className={styles.sectionHead}>
          <span className={styles.eyebrow}>Empezar</span>
          <h2 className={styles.sectionTitle}>
            Y en <span className={styles.sectionTitleAccent}>3 pasos</span> estás ordenado
          </h2>
        </div>

        <div className={styles.pasos}>
          {PASOS_NEGOCIO.map((p, i) => (
            <div key={p.titulo} className={styles.paso}>
              <span className={styles.pasoNum}>{i + 1}</span>
              <span className={styles.pasoEmoji}>{p.emoji}</span>
              <h3 className={styles.pasoTitle}>{p.titulo}</h3>
              <p className={styles.pasoText}>{p.texto}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Planes ─── */}
      <section id="planes" className={styles.section}>
        <div className={styles.sectionHead}>
          <span className={styles.eyebrow}>Planes</span>
          <h2 className={styles.sectionTitle}>
            Un plan para cada <span className={styles.sectionTitleAccent}>etapa</span>
          </h2>
          <p className={styles.sectionSub}>
            Empezá gratis y crecé a tu ritmo. Cambiá de plan cuando quieras.
          </p>
        </div>

        <div className={styles.planes}>
          {PLANES.map((p) => (
            <div key={p.key} className={`${styles.plan} ${p.destacado ? styles.planDestacado : ''}`}>
              {p.destacado && <span className={styles.planBadge}>Más elegido</span>}
              <div className={styles.planNombre}>{p.nombre}</div>
              <div className={styles.planPrecio}>
                {p.precio} <span className={styles.planPeriodo}>{p.periodo}</span>
              </div>
              <p className={styles.planTagline}>{p.tagline}</p>
              <ul className={styles.planList}>
                {p.features.map((f) => (
                  <li key={f} className={styles.planItem}>
                    <span className={styles.planCheck}>✓</span>
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                href="/registro"
                className={p.destacado ? styles.planCtaDestacado : styles.planCta}
              >
                Empezar ahora
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Demo CTA ─── */}
      <section id="demo" className={styles.demoBanda}>
        <div className={styles.blobDemo} aria-hidden="true" />
        <h2 className={styles.demoTitle}>Mirala funcionando en menos de 1 minuto</h2>
        <p className={styles.demoSub}>
          Entrá a la demo con un negocio de ejemplo cargado y probá agenda, cobros y reportes sin
          registrarte.
        </p>
        <div className={styles.demoCtas}>
          <Link href="/login" className={styles.btnBigGhost}>
            Probar la demo
          </Link>
          <Link href="/registro" className={styles.btnBig}>
            Crear mi cuenta
          </Link>
        </div>
      </section>

      {/* ─── Footer ─── */}
      <footer className={styles.footer}>
        <div className={styles.footerBrand}>
          <span className={styles.brandMark}>L</span>
          <span className={styles.footerName}>L&T Agendas</span>
          <p className={styles.footerText}>
            Una sola app para reservar turnos y gestionar tu negocio. L&T Manager, del lado de los
            negocios, ordena todo por detrás.
          </p>
        </div>

        <div className={styles.footerCols}>
          <div>
            <div className={styles.footerColLabel}>Para clientes</div>
            <div className={styles.footerLinks}>
              <Link href="/reservar">Reservar turno</Link>
              <Link href="/login">Mi cuenta</Link>
              <Link href="#clientes">Cómo reservar</Link>
            </div>
          </div>
          <div>
            <div className={styles.footerColLabel}>Para negocios</div>
            <div className={styles.footerLinks}>
              <Link href="/registro">Crear mi negocio</Link>
              <Link href="/login">Ingresar a L&T Manager</Link>
              <Link href="#funciones">Funciones</Link>
              <Link href="#planes">Planes</Link>
            </div>
          </div>
          <div>
            <div className={styles.footerColLabel}>Soporte</div>
            <div className={styles.footerLinks}>
              <a href="mailto:soporte@ltmanager.com">soporte@ltmanager.com</a>
              <a href="#planes">FAQ</a>
            </div>
          </div>
        </div>

        <div className={styles.footerBottom}>
          © 2026 L&T Agendas · Todos los derechos reservados.
        </div>
      </footer>
    </div>
  );
}