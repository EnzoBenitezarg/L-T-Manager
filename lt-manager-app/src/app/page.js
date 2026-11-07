import Link from 'next/link';
import { getUsuario } from '@/lib/auth';
import { PLANES, puedeEntrarAlPanel, DIAS_TRIAL } from '@/lib/planes';
import { TIPOS } from '@/lib/permisos';
import ToggleTema from '@/components/landing/ToggleTema';
import styles from './landing.module.css';

export const metadata = {
  title: 'B&T Manager · Tu negocio ordenado, sin aprender un sistema',
  description:
    'Turnos, cobros, deudas y stock en una pantalla. Si no sabés cómo hacer algo, se lo pedís por escrito y te lleva. Tres días gratis, sin tarjeta.',
  openGraph: {
    title: 'B&T Manager · Tu negocio ordenado, sin aprender un sistema',
    description: 'Turnos, cobros, deudas y stock en una pantalla. Tres días gratis, sin tarjeta.',
    type: 'website',
    url: process.env.APP_URL || 'http://localhost:3000',
    siteName: 'B&T Manager',
    locale: 'es_AR',
  },
};

const SIN_PARpadeo = `(()=>{try{var t=localStorage.getItem('bt-landing-tema');document.documentElement.dataset.landing=t==='oscuro'?'oscuro':'claro';}catch(e){document.documentElement.dataset.landing='claro';}})()`;

const NAV = [
  { label: 'Qué resuelve', href: '#resuelve' },
  { label: 'El agente', href: '#agente' },
  { label: 'Precios', href: '#precios' },
  { label: 'Preguntas', href: '#preguntas' },
];

const PROBLEMAS = [
  'Se te cruzan dos turnos a la misma hora.',
  'El fiado está en un cuaderno y no sabés cuánto te deben.',
  'Comprás stock sin saber qué te falta.',
  'Al cerrar, la caja no coincide.',
];

const ACCIONES = [
  {
    titulo: 'Turnos',
    texto: 'Un cliente reserva desde el link y aparece en tu agenda.',
    ejemplo: 'Nadie más puede tomar ese horario.',
  },
  {
    titulo: 'Cobros',
    texto: 'Cobrás en efectivo, transferencia o tarjeta.',
    ejemplo: 'Queda en la caja del día, sin sumar a mano.',
  },
  {
    titulo: 'Deudas',
    texto: 'Anotás lo que quedó fiado.',
    ejemplo: 'Ves el saldo de cada cliente y cuánto falta.',
  },
  {
    titulo: 'Stock',
    texto: 'Cargás lo que tenés en el local.',
    ejemplo: 'Te avisa qué está por debajo del mínimo.',
  },
  {
    titulo: 'Caja',
    texto: 'Al final del día ves lo que entró y lo que salió.',
    ejemplo: 'Sabés si la plata del cajón coincide.',
  },
];

const EJEMPLOS_AGENTE = [
  'Cobrá el turno de Ana.',
  'Anotá que Pedro debe 3.000.',
  '¿Cuánto entró hoy?',
  'Cargá los turnos del viernes.',
];

const PASOS = [
  {
    titulo: 'Elegís el rubro',
    texto: 'El panel se arma con las secciones que usa tu negocio. No ves lo que no te sirve.',
  },
  {
    titulo: 'Cargás datos de ejemplo',
    texto: 'Quedan marcados como demo y los borrás con un botón cuando quieras.',
  },
  {
    titulo: 'Hacés lo primero',
    texto: 'Crear un turno, cobrar y anotar una deuda. En cinco minutos ya sabés usarlo.',
  },
];

const FAQS = [
  {
    p: '¿Necesito saber de computación?',
    r: 'No. Si sabés usar WhatsApp, sabés usar esto. Y si te trabás, se lo pedís al agente en tus palabras: te muestra el botón y te explica qué hace.',
  },
  {
    p: '¿Funciona en el celular?',
    r: 'Sí. Funciona en el navegador del teléfono y de la computadora. No se instala nada.',
  },
  {
    p: '¿Mis clientes necesitan una cuenta?',
    r: 'No. Reservan con nombre y teléfono desde tu link. La cuenta es opcional, para ver el historial.',
  },
  {
    p: '¿Qué pasa si dos personas reservan el mismo horario?',
    r: 'El horario se bloquea cuando se confirma la primera reserva. La segunda persona ve el hueco ocupado.',
  },
  {
    p: '¿Cobran comisión por turno?',
    r: 'No. Pagás el plan y nada más. La plata de tus clientes no pasa por nosotros.',
  },
  {
    p: '¿Puedo irme con mis datos?',
    r: 'Sí. Desde Configuración descargás clientes, turnos y cobros en un archivo, cuando quieras.',
  },
  {
    p: '¿La aplicación manda mensajes por WhatsApp?',
    r: 'No. Prepara el mensaje y lo abrís en tu WhatsApp. Nunca escribe por vos ni usa tu número.',
  },
  {
    p: '¿Y si no me sirve?',
    r: 'Los tres días son gratis y sin tarjeta. Si no te convence, no pagás nada y no quedás atado.',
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
              Tu negocio, ordenado.
              <br />
              Sin aprender ningún sistema.
            </h1>
            <p className={styles.entrada}>
              B&amp;T Manager junta los turnos, la caja, las deudas y el stock en una sola pantalla. Y cuando
              no sabés cómo hacer algo, se lo pedís por escrito y te lleva.
            </p>
            <div className={styles.accionesHero}>
              <Link href="/registro" className={styles.boton}>
                Probar {DIAS_TRIAL} días gratis
              </Link>
              <a href="#precios" className={styles.enlace}>
                Ver precios
              </a>
            </div>
            <p className={styles.nota}>
              Sin tarjeta. Sin comisión por turno. Podés irte cuando quieras.
            </p>
          </div>

          <figure className={styles.panelFigura}>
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
            <figcaption className={styles.panelPie}>
              Un día de muestra. Los números de tu negocio son los tuyos.
            </figcaption>
          </figure>
        </section>

        <section className={styles.problema} aria-labelledby="problema">
          <h2 id="problema" className={styles.h2}>
            ¿Te suena esto?
          </h2>
          <ul className={styles.problemaLista}>
            {PROBLEMAS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <p className={styles.problemaCierre}>
            No necesitás un sistema más grande. Necesitás que alguien te ayude a usarlo.
          </p>
        </section>

        <section id="resuelve" className={styles.resuelve} aria-labelledby="resuelve-titulo">
          <h2 id="resuelve-titulo" className={styles.h2}>
            Cinco cosas que se resuelven solas.
          </h2>
          <p className={styles.bajada}>
            Se pueden hacer con un botón o pidiéndoselas al agente. Ningún camino es obligatorio.
          </p>

          <dl className={styles.listaAcciones}>
            {ACCIONES.map((a) => (
              <div key={a.titulo} className={styles.accion}>
                <dt>{a.titulo}</dt>
                <dd>
                  {a.texto} <span className={styles.ejemplo}>{a.ejemplo}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="agente" className={styles.agente} aria-labelledby="agente-titulo">
          <div className={styles.agenteTexto}>
            <h2 id="agente-titulo" className={styles.h2}>
              Le hablás como le hablarías a alguien del mostrador.
            </h2>
            <p className={styles.bajada}>
              Escribís lo que necesitás y el agente lo resuelve. Si es una pregunta, te explica. Si es una
              acción, te muestra qué va a cambiar y espera tu respuesta.
            </p>

            <ul className={styles.ejemplos} aria-label="Ejemplos de pedidos">
              {EJEMPLOS_AGENTE.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>

            <p className={styles.reglas}>
              Las acciones delicadas, como borrar, anular o cancelar, siempre piden confirmación. También
              respeta los permisos de cada persona del equipo.
            </p>
          </div>

          <div className={styles.modos}>
            <article className={styles.modo}>
              <h3>Con aprobación</h3>
              <p className={styles.modoEtiqueta}>Recomendado para empezar</p>
              <p>
                El agente propone la acción y vos decidís. Ves el antes y el después antes de aceptar.
              </p>
            </article>
            <article className={styles.modo}>
              <h3>Acceso total</h3>
              <p className={styles.modoEtiqueta}>Para cuando ya hay confianza</p>
              <p>
                Le decís qué hacer y lo hace sin preguntar. Las acciones destructivas siguen pidiendo
                confirmación.
              </p>
            </article>
          </div>
        </section>

        <section className={styles.empezar} aria-labelledby="empezar-titulo">
          <h2 id="empezar-titulo" className={styles.h2}>
            En cinco minutos ya lo estás usando.
          </h2>
          <ol className={styles.pasos}>
            {PASOS.map((p, i) => (
              <li key={p.titulo}>
                <span className={styles.pasoNumero}>{i + 1}</span>
                <div>
                  <h3>{p.titulo}</h3>
                  <p>{p.texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.confianza} aria-labelledby="confianza-titulo">
          <h2 id="confianza-titulo" className={styles.h2}>
            Quiénes están atrás.
          </h2>
          <div className={styles.confianzaGrilla}>
            <p>
              <strong>B&amp;T Software</strong> es un equipo chico de Argentina. No somos una agencia ni un
              fondo.
            </p>
            <p>
              Si algo no funciona, escribís a{' '}
              <a href="mailto:soporte@ltmanager.com">soporte@ltmanager.com</a> y te contesta una persona,
              no un robot.
            </p>
            <p>
              Cada negocio ve solo sus datos. Podés exportarlos completos desde Configuración cuando
              quieras.
            </p>
            <p>
              No mandamos mensajes por WhatsApp en tu nombre ni usamos tu número. Preparamos el texto y lo
              mandás vos.
            </p>
          </div>
        </section>

        <section id="precios" className={styles.precios} aria-labelledby="precios-titulo">
          <h2 id="precios-titulo" className={styles.h2}>
            Un precio claro. Sin sorpresas.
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
            {DIAS_TRIAL} días gratis, sin tarjeta. Sin comisión por turno. El cobro anual todavía no está
            disponible.
          </p>
        </section>

        <section id="preguntas" className={styles.preguntas} aria-labelledby="preguntas-titulo">
          <h2 id="preguntas-titulo" className={styles.h2}>
            Las preguntas que siempre nos hacen.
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
            <a href="#resuelve">Qué resuelve</a>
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
