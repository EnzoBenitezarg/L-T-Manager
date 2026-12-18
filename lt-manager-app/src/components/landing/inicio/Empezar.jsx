import Link from 'next/link';
import { SEGMENTOS_VISIBLES } from '@/lib/landingRubros';
import { MAIL_SOPORTE } from '@/lib/contacto';
import s from '@/app/inicio.module.css';
import x from './landing.module.css';

const PASOS = [
  ['Creás la cuenta', 'Con Google o con tu email. Elegís tu rubro y la app muestra solo lo que usás.'],
  ['Cargás tus servicios', 'En los rubros más comunes ya vienen servicios con precios de ejemplo: los cambiás y listo.'],
  ['Pasás tu link', 'Lo ponés en Instagram o WhatsApp y empiezan a llegar las reservas.'],
];

// Cómo se empieza y para quién está hecho.
export default function Empezar() {
  return (
    <section className={`${s.seccion} ${x.fondoPapel}`} aria-labelledby="empezar-titulo">
      <div className={s.contenedor}>
        <h2 className={`${s.titulo2} ${s.revelar}`} id="empezar-titulo">
          Lo dejás andando en una tarde
        </h2>
        <p className={`${s.bajada} ${s.revelar}`}>
          Si tenés tus clientes en un cuaderno o en otro sistema, escribinos a{' '}
          <a href={`mailto:${MAIL_SOPORTE}`}>{MAIL_SOPORTE}</a> y te ayudamos a pasarlos.
        </p>

        <ol className={x.pasos}>
          {PASOS.map(([titulo, texto], i) => (
            <li key={titulo} className={`${x.paso} ${s.revelar}`} style={{ '--i': i }}>
              <span className={x.pasoNumero} aria-hidden="true">
                {i + 1}
              </span>
              <h3>{titulo}</h3>
              <p>{texto}</p>
            </li>
          ))}
        </ol>

        <div className={`${x.rubros} ${s.revelar}`} id="rubros">
          <h3 className={x.rubrosTitulo}>Hecho para barberías, peluquerías y estéticas</h3>
          <ul className={x.rubrosLista}>
            {SEGMENTOS_VISIBLES.map((seg) => (
              <li key={seg.slug}>
                <Link href={`/para/${seg.slug}`} className={x.rubroLink}>
                  {seg.nombre}
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
          <p className={x.rubrosNota}>
            Locales de 1 a 5 personas que trabajan con turnos. También sirve para gimnasios,
            estudios de yoga, canchas, veterinarias, kioscos, almacenes y talleres.
          </p>
        </div>
      </div>
    </section>
  );
}
