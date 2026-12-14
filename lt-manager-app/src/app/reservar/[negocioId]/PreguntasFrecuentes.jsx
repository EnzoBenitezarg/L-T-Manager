import Picto from '@/components/ui/Picto';
import piezas from './piezas.module.css';

// Preguntas frecuentes con <details>: abren y cierran sin JavaScript.
export default function PreguntasFrecuentes({ preguntas }) {
  if (!preguntas?.length) return null;
  return (
    <section className={piezas.faq} aria-labelledby="faq-titulo">
      <h2 className={piezas.faqTitulo} id="faq-titulo">
        <Picto nombre="pregunta" size={22} /> Preguntas frecuentes
      </h2>
      <div className={piezas.faqLista}>
        {preguntas.map((q) => (
          <details key={q.p} className={piezas.faqItem}>
            <summary>{q.p}</summary>
            <p>{q.r}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
