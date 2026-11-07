import Link from 'next/link';
import { getUsuario } from '@/lib/auth';
import { PLANES, puedeEntrarAlPanel, DIAS_TRIAL } from '@/lib/planes';
import { TIPOS } from '@/lib/permisos';
import ToggleTema from '@/components/landing/ToggleTema';
import { MASCOTAS, GlifoRubro } from '@/components/landing/Mascotas';
import styles from './landing.module.css';

export const metadata = {
  title: 'B&T Manager · El agente de IA que ordena tu negocio',
  description:
    'Turnos, cobros, deudas, stock y reservas online en una pantalla. Un agente de IA que entiende lo que le pedís. Tres días gratis, sin tarjeta.',
  openGraph: {
    title: 'B&T Manager · El agente de IA que ordena tu negocio',
    description: 'Turnos, cobros, deudas y stock en una pantalla. Tres días gratis, sin tarjeta.',
    type: 'website',
    url: process.env.APP_URL || 'http://localhost:3000',
    siteName: 'B&T Manager',
    locale: 'es_AR',
  },
};

const SIN_PARpadeo = `(()=>{try{var t=localStorage.getItem('bt-landing-tema');document.documentElement.dataset.landing=t==='oscuro'?'oscuro':'claro';if(sessionStorage.getItem('bt-landing-intro')){document.documentElement.dataset.intro='off';}else{sessionStorage.setItem('bt-landing-intro','1');}}catch(e){document.documentElement.dataset.landing='claro';}})()`;

const NAV = [
  { label: 'Qué incluye', href: '#incluye' },
  { label: 'Milo', href: '#milo' },
  { label: 'Precios', href: '#precios' },
  { label: 'Preguntas', href: '#preguntas' },
];

const PROBLEMAS = [
  'Se te cruzan dos turnos a la misma hora.',
  'El fiado está en un cuaderno.',
  'Comprás stock sin saber qué falta.',
  'Al cerrar, la caja no coincide.',
];

const INCLUYE = [
  'Reservas online con link',
  'Recordatorios por WhatsApp',
  'Agenda por profesional',
  'Lista de espera',
  'Cobros con pago mixto',
  'Caja con cierre',
  'Deudas y fiado',
  'Stock con vencimientos',
  'Compras y proveedores',
  'Presupuestos',
  'Comisiones y liquidaciones',
  'Reportes y números',
  'Clientes con historial',
  'Puntos y sellos',
  'Membresías y cuotas',
  'Clases con cupos',
  'Usuarios con permisos',
  'Varios locales',
  'Exportar tus datos',
  'Modo claro y oscuro',
];

const PASOS = [
  'Elegís el rubro y el panel se arma.',
  'Cargás datos de ejemplo, que después borrás.',
  'Creás un turno, cobrás y anotás una deuda.',
];

const FAQS = [
  {
    p: '¿Necesito saber de computación?',
    r: 'No. Si sabés usar WhatsApp, sabés usar esto. Y si te trabás, se lo pedís al agente en tus palabras: te muestra el botón y te explica.',
  },
  {
    p: '¿El agente hace lo que quiere?',
    r: 'No. Por defecto propone y espera tu aprobación. Si elegís acceso total, ejecuta sin preguntar, salvo borrar, anular o cancelar, que siempre piden confirmación.',
  },
  {
    p: '¿Funciona en el celular?',
    r: 'Sí, en el navegador del teléfono y de la computadora. No se instala nada.',
  },
  {
    p: '¿Cobran comisión por turno?',
    r: 'No. Pagás el plan y nada más. La plata de tus clientes no pasa por nosotros.',
  },
  {
    p: '¿Mandan mensajes por WhatsApp?',
    r: 'No. Preparan el texto y lo abrís en tu WhatsApp. Nunca escriben por vos ni usan tu número.',
  },
  {
    p: '¿Puedo irme con mis datos?',
    r: 'Sí. Desde Configuración descargás clientes, turnos y cobros completos cuando quieras.',
  },
];

export default async function LandingPage() {
  const usuario = await getUsuario();
  const destinoPanel = !usuario
    ? null
    : usuario.tipo === TIPOS.CLIENTE
      ? '/cuenta'
      : puedeEntrarAlPanel(usuario)
        ? '/dashboard'
        : '/plan';

  return (
    <div className={styles.page}>
      <script dangerouslySetInnerHTML={{ __html: SIN_PARpadeo }} />

      <div className={styles.intro} aria-hidden="true">
        <div className={styles.introCaja}>
          <p className={styles.introMarca}>B&amp;T Manager</p>
          <div className={styles.introBarra}>
            <span />
          </div>
        </div>
      </div>

      <a className={styles.skip} href="#contenido">
        Saltar al contenido
      </a>

      <header className={styles.header}>
        <Link href="/" className={styles.marca} aria-label="B&T Manager, inicio">
          B&amp;T Manager
        </Link>

        <nav className={styles.nav} aria-label="Principal">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className={styles.navLink}>
              {item.label}
            </a>
          ))}
        </nav>

        <div className={styles.headerAcciones}>
          <ToggleTema />
          {destinoPanel ? (
            <Link href={destinoPanel} className={styles.boton}>
              Ir a mi panel
            </Link>
          ) : (
            <>
              <Link href="/login" className={styles.enlace}>
                Ingresar
              </Link>
              <Link href="/registro" className={styles.boton}>
                Empezar gratis
              </Link>
            </>
          )}
        </div>
      </header>

      <main id="contenido">
        <section className={styles.hero}>
          <div className={styles.heroTexto}>
            <h1 className={styles.titulo}>
              <span className={styles.linea}>
                <span className={styles.lineaInt}>El agente de IA que</span>
              </span>
              <span className={styles.linea}>
                <span className={styles.lineaInt}>ordena tu negocio.</span>
              </span>
            </h1>
            <p className={styles.entrada}>
              Turnos, cobros, deudas, stock y reservas en una pantalla. Le pedís lo que necesitás y lo
              resuelve contigo.
            </p>
            <div className={styles.accionesHero}>
              <Link href="/registro" className={styles.boton}>
                Probar {DIAS_TRIAL} días gratis
              </Link>
              <a href="#precios" className={styles.enlace}>
                Ver precios
              </a>
            </div>
            <p className={styles.nota}>Sin tarjeta. Sin comisión por turno.</p>
          </div>

          <figure className={`${styles.panelFigura} ${styles.entradaPanel}`}>
            <div className={styles.panel}>
              <div className={styles.panelCabecera}>
                <span>Hoy</span>
                <span className={styles.panelModo}>Con aprobación</span>
              </div>
              <p className={styles.panelSaludo}>Buenos días. Tenés 7 turnos y una seña sin confirmar.</p>

              <div className={styles.panelMetricas}>
                <div>
                  <span className={styles.metricaEtiqueta}>En caja</span>
                  <span className={styles.metricaValor}>$142.500</span>
                </div>
                <div>
                  <span className={styles.metricaEtiqueta}>Por cobrar</span>
                  <span className={styles.metricaValor}>$38.000</span>
                </div>
                <div>
                  <span className={styles.metricaEtiqueta}>Para reponer</span>
                  <span className={styles.metricaValor}>3</span>
                </div>
              </div>

              <ul className={styles.panelLista}>
                <li>
                  <span className={styles.hora}>09:00</span>
                  <span>Juan · Corte</span>
                  <span className={styles.estadoOk}>Cobrado</span>
                </li>
                <li>
                  <span className={styles.hora}>10:30</span>
                  <span>Marta · Color</span>
                  <span className={styles.estadoPendiente}>Seña</span>
                </li>
                <li>
                  <span className={styles.hora}>12:00</span>
                  <span>Lucas · Barba</span>
                  <span className={styles.estadoOk}>Cobrado</span>
                </li>
              </ul>
            </div>
            <figcaption className={styles.panelPie}>Ejemplo de un día.</figcaption>
          </figure>
        </section>

        <section className={styles.problema} aria-labelledby="problema">
          <h2 id="problema" className={styles.h2}>
            ¿Te suena?
          </h2>
          <ul className={styles.problemaLista}>
            {PROBLEMAS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </section>

        <section id="incluye" className={styles.incluye} aria-labelledby="incluye-titulo">
          <h2 id="incluye-titulo" className={styles.h2}>
            Todo lo que incluye.
          </h2>
          <ul className={styles.incluyeLista}>
            {INCLUYE.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </section>

        <section id="milo" className={styles.milo} aria-labelledby="milo-titulo">
          <div className={styles.miloTexto}>
            <h2 id="milo-titulo" className={styles.h2}>
              Milo, el que te ayuda.
            </h2>
            <p className={styles.bajada}>
              Es la cara del agente. Cambia de forma según tu rubro, te saluda cuando abrís el panel y
              señala el botón que sigue.
            </p>
            <p className={styles.bajada}>
              Por defecto propone y espera tu aprobación. Si preferís velocidad, activás el acceso total.
              Borrar, anular o cancelar siempre piden confirmación.
            </p>
          </div>

          <ul className={styles.miloGrid}>
            {MASCOTAS.map((m) => (
              <li key={m.rubro} className={styles.miloItem}>
                <span className={styles.miloIcono}>
                  <GlifoRubro icono={m.icono} />
                </span>
                <span className={styles.miloRubro}>{m.rubro}</span>
                <span className={styles.miloForma}>{m.forma}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.empezar} aria-labelledby="empezar-titulo">
          <h2 id="empezar-titulo" className={styles.h2}>
            Cinco minutos.
          </h2>
          <ol className={styles.pasos}>
            {PASOS.map((p, i) => (
              <li key={p}>
                <span className={styles.pasoNumero}>{i + 1}</span>
                <p>{p}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="precios" className={styles.precios} aria-labelledby="precios-titulo">
          <h2 id="precios-titulo" className={styles.h2}>
            Precio claro, sin sorpresas.
          </h2>

          <div className={styles.planes}>
            {PLANES.map((plan) => (
              <article
                key={plan.key}
                className={`${styles.plan} ${plan.destacado ? styles.planDestacado : ''}`}
              >
                <h3>{plan.nombre}</h3>
                <p className={styles.planPara}>{plan.tagline}</p>
                <p className={styles.planPrecio}>
                  {plan.precio}
                  <span className={styles.planPeriodo}> /mes</span>
                </p>
                <ul>
                  {plan.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
                <Link href="/registro" className={styles.boton}>
                  Empezar
                </Link>
              </article>
            ))}
          </div>

          <p className={styles.planNota}>
            {DIAS_TRIAL} días gratis, sin tarjeta. Sin comisión por turno.
          </p>
        </section>

        <section className={styles.confianza} aria-labelledby="confianza-titulo">
          <h2 id="confianza-titulo" className={styles.h2}>
            Sin letra chica.
          </h2>
          <div className={styles.confianzaGrilla}>
            <p>
              <strong>Tres días gratis y sin tarjeta.</strong> Si no te sirve, no pagás nada.
            </p>
            <p>
              <strong>El precio es el que ves.</strong> Sin comisión por turno ni costos escondidos.
            </p>
            <p>
              <strong>Tus datos son tuyos.</strong> Los exportás completos desde Configuración cuando
              quieras.
            </p>
            <p>
              <strong>Contesta una persona.</strong> Escribís a{' '}
              <a href="mailto:soporte@ltmanager.com">soporte@ltmanager.com</a> y te responde alguien del
              equipo, no un robot.
            </p>
          </div>
        </section>

        <section id="preguntas" className={styles.preguntas} aria-labelledby="preguntas-titulo">
          <h2 id="preguntas-titulo" className={styles.h2}>
            Preguntas frecuentes.
          </h2>
          <div className={styles.faqs}>
            {FAQS.map((f) => (
              <details key={f.p} className={styles.faq}>
                <summary>{f.p}</summary>
                <p>{f.r}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={styles.cierre}>
          <h2 className={styles.cierreTitulo}>
            Probalo con tu negocio.
            <br />
            Si no te sirve, no pagás.
          </h2>
          <div className={styles.accionesHero}>
            <Link href="/registro" className={styles.boton}>
              Empezar gratis
            </Link>
            <Link href="/login" className={styles.enlace}>
              Ya tengo cuenta
            </Link>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <p className={styles.footerMarca}>B&amp;T Manager</p>
        <div className={styles.footerColumnas}>
          <div>
            <h3>Producto</h3>
            <a href="#incluye">Qué incluye</a>
            <a href="#precios">Precios</a>
            <Link href="/reservar">Reservar un turno</Link>
          </div>
          <div>
            <h3>Legal</h3>
            <Link href="/legal/terminos">Términos</Link>
            <Link href="/legal/privacidad">Privacidad</Link>
            <Link href="/legal/cookies">Cookies</Link>
            <Link href="/legal/seguridad">Seguridad</Link>
          </div>
          <div>
            <h3>Contacto</h3>
            <a href="mailto:soporte@ltmanager.com">soporte@ltmanager.com</a>
          </div>
        </div>
        <p className={styles.footerPie}>B&amp;T Software · Argentina</p>
      </footer>
    </div>
  );
}



