import Link from 'next/link';
import { getUsuario } from '@/lib/auth';
import { PLANES, puedeEntrarAlPanel, DIAS_TRIAL } from '@/lib/planes';
import { TIPOS } from '@/lib/permisos';
import styles from './landing.module.css';

export const metadata = {
  title: 'B&T Manager · El agente que ya sabe usar el software',
  description:
    'Un agente para negocios pequeños. Conoce tus turnos, tu caja y tu stock, y ejecuta lo que le pides. Prueba gratis sin tarjeta.',
  openGraph: {
    title: 'B&T Manager · El agente que ya sabe usar el software',
    description: 'Turnos, cobros, deudas y stock. El agente propone y ejecuta con tu permiso.',
    type: 'website',
    url: process.env.APP_URL || 'http://localhost:3000',
    siteName: 'B&T Manager',
    locale: 'es_AR',
  },
};

const NAV = [
  { label: 'El agente', href: '#agente' },
  { label: 'Acciones', href: '#acciones' },
  { label: 'Módulos', href: '#modulos' },
  { label: 'Precios', href: '#precios' },
];

const PROBLEMAS = [
  'Dos clientes en el mismo horario.',
  'Deudas anotadas en papel.',
  'Stock controlado a ojo.',
  'Una caja que no cierra.',
];

const ACCIONES = [
  {
    n: '01',
    titulo: 'Crear turno',
    texto: 'Eliges cliente, servicio y horario. El agente avisa si el hueco ya está ocupado.',
  },
  {
    n: '02',
    titulo: 'Cobrar',
    texto: 'Efectivo, transferencia, tarjeta o mixto. Queda registrado en la caja del día.',
  },
  {
    n: '03',
    titulo: 'Anotar deuda',
    texto: 'El fiado deja de vivir en un cuaderno. Se ve el saldo y cuánto falta.',
  },
  {
    n: '04',
    titulo: 'Reponer stock',
    texto: 'El agente marca lo que está por debajo del mínimo y sugiere qué comprar.',
  },
  {
    n: '05',
    titulo: 'Ver la caja',
    texto: 'Lo que entró, lo que salió y la diferencia. Sin sumar a mano.',
  },
];

const MODULOS = [
  {
    grupo: 'Operación',
    items: ['Hoy', 'Turnos', 'Clientes', 'Cobros', 'Ventas', 'Gastos', 'Mi zona'],
  },
  { grupo: 'Catálogo', items: ['Servicios', 'Productos', 'Compras', 'Presupuestos'] },
  { grupo: 'Análisis', items: ['Números', 'Mensajes'] },
  { grupo: 'Sistema', items: ['Configuración'] },
];

const FAQS = [
  {
    p: '¿Reemplaza a WhatsApp?',
    r: 'No. La app prepara el mensaje y lo abres en tu WhatsApp. Nunca envía por ti.',
  },
  {
    p: '¿El agente hace lo que quiere?',
    r: 'No. Por defecto propone y espera tu aprobación. Si eliges acceso total, ejecuta sin preguntar, salvo acciones destructivas: borrar, anular o cancelar siempre piden confirmación.',
  },
  {
    p: '¿Respeta los permisos del equipo?',
    r: 'Sí. Dueño, encargado y empleado tienen alcances distintos, y el servidor lo valida en cada pedido.',
  },
  {
    p: '¿Qué datos ve la inteligencia artificial?',
    r: 'Nombres y montos del negocio. Los teléfonos y correos no se envían al modelo.',
  },
  {
    p: '¿Necesito instalar algo?',
    r: 'No. Funciona en el navegador del mostrador y en el teléfono.',
  },
  {
    p: '¿Emiten factura electrónica?',
    r: 'Todavía no. Hoy hay comprobante interno y una planilla mensual para tu contador.',
  },
];

function precioDe(plan) {
  return plan.precio;
}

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
      <a className={styles.skip} href="#contenido">
        Saltar al contenido
      </a>

      <header className={styles.header}>
        <Link href="/" className={styles.marca} aria-label="B&T Manager, inicio">
          <span className={styles.marcaPunto} aria-hidden="true" />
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
          {destinoPanel ? (
            <Link href={destinoPanel} className={styles.botonSolido}>
              Ir a mi panel
            </Link>
          ) : (
            <>
              <Link href="/login" className={styles.enlaceSuave}>
                Ingresar
              </Link>
              <Link href="/registro" className={styles.botonSolido}>
                Empezar gratis
              </Link>
            </>
          )}
        </div>
      </header>

      <main id="contenido">
        {/* Hero: la tesis del producto, sin adornos */}
        <section className={styles.hero}>
          <div className={styles.heroTexto}>
            <p className={styles.kicker}>Agent as a Service</p>
            <h1 className={styles.titulo}>
              Otros venden software.
              <br />
              <span className={styles.tituloAcento}>Aquí trabajas con un empleado</span> que ya sabe usarlo.
            </h1>
            <p className={styles.entrada}>
              B&amp;T Manager conoce tus turnos, tu caja y tu stock. Le pides algo y lo hace: cobra, agenda,
              anota una deuda, marca lo que falta reponer.
            </p>
            <div className={styles.accionesHero}>
              <Link href="/registro" className={styles.botonSolido}>
                Probar {DIAS_TRIAL} días gratis
              </Link>
              <a href="#agente" className={styles.enlaceSuave}>
                Ver cómo trabaja
              </a>
            </div>
            <p className={styles.notaHero}>Sin tarjeta. Sin comisión por turno.</p>
          </div>

          {/* Fragmento real del panel: números que cierran */}
          <aside className={styles.panel} aria-label="Ejemplo del panel de hoy">
            <div className={styles.panelCabecera}>
              <span>Hoy</span>
              <span className={styles.panelModo}>Con aprobación</span>
            </div>
            <p className={styles.panelSaludo}>Buenos días. Tienes 7 turnos y una seña sin confirmar.</p>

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

            <p className={styles.panelPie}>Los cuatro turnos restantes siguen abajo.</p>
          </aside>
        </section>

        {/* El problema, en el idioma del dueño */}
        <section className={styles.problema} aria-labelledby="problema-titulo">
          <h2 id="problema-titulo" className={styles.seccionTitulo}>
            El día se rompe en cuatro lugares.
          </h2>
          <ul className={styles.problemaLista}>
            {PROBLEMAS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <p className={styles.problemaCierre}>
            No hace falta un sistema más grande. Hace falta alguien que lo maneje contigo.
          </p>
        </section>

        {/* El agente y sus dos modos */}
        <section id="agente" className={styles.agente} aria-labelledby="agente-titulo">
          <div className={styles.agenteIntro}>
            <p className={styles.kicker}>El agente</p>
            <h2 id="agente-titulo" className={styles.seccionTitulo}>
              Conoce el negocio. Explica lo que ve. Ejecuta con tu permiso.
            </h2>
            <p className={styles.parrafo}>
              No es un chatbot al costado del panel. Lee tus datos reales, responde y propone la acción
              concreta. Si no está seguro, pregunta antes de tocar nada.
            </p>
            <ul className={styles.hechos}>
              <li>Guía paso a paso y señala el control siguiente.</li>
              <li>Respeta el rol de cada persona del equipo.</li>
              <li>No inventa datos ni ve otros negocios.</li>
            </ul>
          </div>

          <div className={styles.modos}>
            <article className={styles.modo}>
              <h3 className={styles.modoTitulo}>Con aprobación</h3>
              <p className={styles.modoEtiqueta}>Modo por defecto</p>
              <p className={styles.modoTexto}>
                El agente propone y espera. Ves qué va a cambiar y aceptas o rechazas.
              </p>
              <p className={styles.modoPara}>Para empezar y para lo delicado.</p>
            </article>

            <article className={styles.modo}>
              <h3 className={styles.modoTitulo}>Acceso total</h3>
              <p className={styles.modoEtiqueta}>Para quien ya confía</p>
              <p className={styles.modoTexto}>
                Le dices qué hacer y lo ejecuta sin preguntar. Las acciones destructivas siguen pidiendo
                confirmación.
              </p>
              <p className={styles.modoPara}>Para el día a día, cuando ya hay confianza.</p>
            </article>
          </div>
        </section>

        {/* Las cinco acciones */}
        <section id="acciones" className={styles.acciones} aria-labelledby="acciones-titulo">
          <h2 id="acciones-titulo" className={styles.seccionTitulo}>
            Cinco cosas resuelven el día.
          </h2>
          <p className={styles.parrafo}>
            Se pueden hacer con un botón o pidiéndoselas al agente. Ningún camino es obligatorio.
          </p>

          <ol className={styles.listaAcciones}>
            {ACCIONES.map((a) => (
              <li key={a.n} className={styles.accion}>
                <span className={styles.accionNumero}>{a.n}</span>
                <h3 className={styles.accionTitulo}>{a.titulo}</h3>
                <p className={styles.accionTexto}>{a.texto}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Módulos: el menú como texto, no como tarjetas */}
        <section id="modulos" className={styles.modulos} aria-labelledby="modulos-titulo">
          <div className={styles.modulosIntro}>
            <h2 id="modulos-titulo" className={styles.seccionTitulo}>
              Todo el menú, siempre a la vista.
            </h2>
            <p className={styles.parrafo}>
              Sin modo simple que esconda secciones. Cuatro grupos, en el orden en que se trabaja.
            </p>
          </div>

          <div className={styles.modulosGrilla}>
            {MODULOS.map((m) => (
              <div key={m.grupo} className={styles.grupoModulo}>
                <h3 className={styles.grupoTitulo}>{m.grupo}</h3>
                <ul className={styles.grupoLista}>
                  {m.items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Onboarding */}
        <section className={styles.onboarding} aria-labelledby="onboarding-titulo">
          <h2 id="onboarding-titulo" className={styles.seccionTitulo}>
            Cinco minutos hasta el primer turno.
          </h2>
          <ol className={styles.pasos}>
            <li>
              <span className={styles.pasoNumero}>1</span>
              <div>
                <h3>Eliges el rubro</h3>
                <p>El panel se arma con los módulos que corresponden a tu negocio.</p>
              </div>
            </li>
            <li>
              <span className={styles.pasoNumero}>2</span>
              <div>
                <h3>Cargas datos de ejemplo</h3>
                <p>Quedan marcados como demo y se borran con un botón cuando quieras.</p>
              </div>
            </li>
            <li>
              <span className={styles.pasoNumero}>3</span>
              <div>
                <h3>El agente propone lo primero</h3>
                <p>Crear un turno, cobrar y anotar una deuda. Ahí eliges el modo de trabajo.</p>
              </div>
            </li>
          </ol>
        </section>

        {/* Precios */}
        <section id="precios" className={styles.precios} aria-labelledby="precios-titulo">
          <h2 id="precios-titulo" className={styles.seccionTitulo}>
            Precio fijo. Consultas incluidas. Sin comisión por turno.
          </h2>

          <div className={styles.planes}>
            {PLANES.map((plan) => (
              <article key={plan.key} className={`${styles.plan} ${plan.destacado ? styles.planDestacado : ''}`}>
                <h3 className={styles.planNombre}>{plan.nombre}</h3>
                <p className={styles.planPrecio}>
                  {precioDe(plan)}
                  <span className={styles.planPeriodo}> /mes</span>
                </p>
                <ul className={styles.planLista}>
                  {plan.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
                <Link href="/registro" className={styles.botonSolido}>
                  Empezar
                </Link>
              </article>
            ))}
          </div>

          <p className={styles.planNota}>
            {DIAS_TRIAL} días gratis, sin tarjeta. El cobro anual todavía no está disponible.
          </p>
        </section>

        {/* Privacidad y límites */}
        <section className={styles.limites} aria-labelledby="limites-titulo">
          <h2 id="limites-titulo" className={styles.seccionTitulo}>
            Lo que el agente no hace.
          </h2>
          <div className={styles.limitesGrilla}>
            <p>No envía mensajes por WhatsApp. Prepara el texto y lo abres tú.</p>
            <p>No emite factura electrónica.</p>
            <p>No ve los datos de otro negocio.</p>
            <p>No da consejos legales ni impositivos.</p>
            <p>No ejecuta acciones destructivas sin confirmación.</p>
            <p>No reemplaza los botones: los acompaña.</p>
          </div>
        </section>

        {/* Preguntas */}
        <section className={styles.preguntas} aria-labelledby="preguntas-titulo">
          <h2 id="preguntas-titulo" className={styles.seccionTitulo}>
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

        {/* Cierre */}
        <section className={styles.cierre}>
          <h2 className={styles.cierreTitulo}>
            Si sabes explicar tu negocio,
            <br />
            sabes usar B&amp;T Manager.
          </h2>
          <div className={styles.accionesHero}>
            <Link href="/registro" className={styles.botonSolido}>
              Empezar gratis
            </Link>
            <Link href="/login" className={styles.enlaceSuave}>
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
            <a href="#agente">El agente</a>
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
