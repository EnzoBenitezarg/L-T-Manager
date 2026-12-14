'use client';

import Icono from '@/components/ui/Icono';
import { MAX_PREGUNTAS, PREGUNTAS_SUGERIDAS } from '@/lib/paginaNegocio';
import h from '../HorariosReservas.module.css';
import styles from '../TuPagina.module.css';

// Preguntas frecuentes: las que te hacen siempre por WhatsApp, respondidas una vez.
// Una pregunta sin respuesta no se publica (la limpia el servidor).
export default function EditorPreguntas({ preguntas, modo, onChange }) {
  const sugeridas = (PREGUNTAS_SUGERIDAS[modo] || []).filter((s) => !preguntas.some((q) => q.p === s.p));
  const lleno = preguntas.length >= MAX_PREGUNTAS;
  const cambiar = (i, cambio) => onChange(preguntas.map((q, j) => (j === i ? { ...q, ...cambio } : q)));
  const quitar = (i) => onChange(preguntas.filter((_, j) => j !== i));
  const mover = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= preguntas.length) return;
    const lista = [...preguntas];
    [lista[i], lista[j]] = [lista[j], lista[i]];
    onChange(lista);
  };

  return (
    <section className={h.bloque} aria-labelledby="tp-preguntas">
      <div className={h.fila}>
        <div className={h.filaTexto}>
          <h2 className={h.titulo} id="tp-preguntas">Preguntas frecuentes</h2>
          <p className={h.ayuda}>Lo que te preguntan siempre, respondido una vez. Las preguntas sin respuesta no se muestran.</p>
        </div>
        <span className={styles.contador}>{preguntas.length}/{MAX_PREGUNTAS}</span>
      </div>

      {preguntas.length > 0 && (
        <ol className={styles.preguntas}>
          {preguntas.map((q, i) => (
            <li key={i} className={styles.pregunta}>
              <div className={styles.preguntaCampos}>
                <input className={styles.input} value={q.p} maxLength={140} onChange={(e) => cambiar(i, { p: e.target.value })} placeholder="Pregunta" aria-label={`Pregunta ${i + 1}`} />
                <textarea className={h.textarea} rows={2} value={q.r} maxLength={600} onChange={(e) => cambiar(i, { r: e.target.value })} placeholder="Respuesta" aria-label={`Respuesta ${i + 1}`} />
              </div>
              <div className={styles.preguntaAcciones}>
                <button type="button" onClick={() => mover(i, -1)} disabled={i === 0} aria-label="Subir">
                  <Icono nombre="chevronUp" size={18} />
                </button>
                <button type="button" onClick={() => mover(i, 1)} disabled={i === preguntas.length - 1} aria-label="Bajar">
                  <Icono nombre="chevronDown" size={18} />
                </button>
                <button type="button" className={styles.borrarFoto} onClick={() => quitar(i)} aria-label="Quitar pregunta">
                  <Icono nombre="trash" size={17} />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className={styles.sugerencias}>
        <button type="button" className={styles.sugerencia} disabled={lleno} onClick={() => onChange([...preguntas, { p: '', r: '' }])}>
          <Icono nombre="plus" size={15} /> Agregar pregunta
        </button>
        {sugeridas.map((s) => (
          <button key={s.p} type="button" className={styles.sugerencia} disabled={lleno} onClick={() => onChange([...preguntas, { ...s }])}>
            {s.p}
          </button>
        ))}
      </div>
    </section>
  );
}
