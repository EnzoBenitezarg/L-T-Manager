import { DIAS_TRIAL } from '@/lib/planes';
import { MAIL_SOPORTE } from '@/lib/contacto';
import s from '@/app/inicio.module.css';
import x from './landing.module.css';

const PREGUNTAS = [
  {
    p: '¿Necesito saber de computación?',
    r: 'No. Si sabés usar WhatsApp, sabés usar esto. Y si te trabás, se lo pedís a Milo con tus palabras.',
  },
  {
    p: '¿Milo puede hacer cosas sin que me entere?',
    r: 'No. Propone y espera tu aprobación. Borrar o anular pide confirmación siempre, y cada acción queda registrada.',
  },
  {
    p: '¿Mandan mensajes por WhatsApp a mis clientes?',
    r: 'No. La app prepara el texto y vos lo mandás desde tu WhatsApp. Nunca escribe por vos ni usa tu número.',
  },
  {
    p: '¿Cobran comisión por turno?',
    r: 'No. Pagás el plan y nada más. La plata de tus clientes no pasa por nosotros.',
  },
  {
    p: '¿Funciona en el celular?',
    r: 'Sí, desde el navegador del teléfono o de la computadora. No hay que instalar nada.',
  },
  {
    p: `¿Qué pasa cuando terminan los ${DIAS_TRIAL} días de prueba?`,
    r: 'Elegís un plan para seguir. Si no pagás, el panel se bloquea pero tus datos quedan guardados: pagás y seguís donde estabas.',
  },
  {
    p: '¿Puedo llevarme mis datos?',
    r: 'Sí. Desde Ajustes descargás clientes, turnos y cobros cuando quieras.',
  },
];

export default function Preguntas() {
  return (
    <section className={`${s.seccion} ${x.fondoPapel}`} id="preguntas" aria-labelledby="preguntas-titulo">
      <div className={`${s.contenedor} ${x.preguntas}`}>
        <div>
          <h2 className={`${s.titulo2} ${s.revelar}`} id="preguntas-titulo">
            Preguntas frecuentes
          </h2>
          <p className={`${s.bajada} ${s.revelar}`}>
            ¿Quedó algo suelto? Escribinos a <a href={`mailto:${MAIL_SOPORTE}`}>{MAIL_SOPORTE}</a> y te
            contesta una persona.
          </p>
        </div>

        <div className={`${x.listaPreguntas} ${s.revelar}`}>
          {PREGUNTAS.map((item) => (
            <details className={x.pregunta} key={item.p}>
              <summary>
                {item.p}
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </summary>
              <p>{item.r}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
