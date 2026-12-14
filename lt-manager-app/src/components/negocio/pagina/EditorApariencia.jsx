'use client';

import Picto from '@/components/ui/Picto';
import { TONOS, PORTADAS, INSIGNIAS } from '@/lib/paginaNegocio';
import h from '../HorariosReservas.module.css';
import styles from '../TuPagina.module.css';

const iniciales = (n) =>
  String(n || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

// Cómo se ve la página: color, forma de mostrar las fotos y la insignia.
// Cada opción trae una muestra chica para elegir sin tener que imaginar.
export default function EditorApariencia({ pagina, setPagina, nombre, categoria, colorMarca }) {
  return (
    <section className={h.bloque} aria-labelledby="tp-apariencia">
      <h2 className={h.titulo} id="tp-apariencia">Cómo se ve</h2>
      <p className={h.ayuda}>Cada color tiene versión clara y oscura: tus clientes la ven según cómo tengan el celular.</p>

      <fieldset className={styles.grupoOpciones}>
        <legend className={styles.etiqueta}>Color</legend>
        <div className={styles.tonos}>
          {TONOS.map((t) => {
            const muestra = t.key === 'marca' ? colorMarca : t.muestra;
            const deshabilitado = t.key === 'marca' && !colorMarca;
            return (
              <label key={t.key} className={`${styles.tonoOpcion} ${deshabilitado ? styles.opcionApagada : ''}`} title={deshabilitado ? 'Elegí un color de marca en Configuración > Negocio' : undefined}>
                <input type="radio" name="tono" value={t.key} checked={pagina.tono === t.key} disabled={deshabilitado} onChange={() => setPagina({ tono: t.key })} />
                <span className={styles.tonoMuestra} style={{ '--muestra': muestra || 'var(--c-surface-3)' }} aria-hidden="true" />
                <span>{t.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className={styles.dosGrupos}>
        <fieldset className={styles.grupoOpciones}>
          <legend className={styles.etiqueta}>Fotos</legend>
          <div className={styles.opciones}>
            {PORTADAS.map((p) => (
              <label key={p.key} className={styles.opcion}>
                <input type="radio" name="portada" value={p.key} checked={pagina.portada === p.key} onChange={() => setPagina({ portada: p.key })} />
                <span className={`${styles.esquema} ${p.key === 'mosaico' ? styles.esquemaMosaico : ''}`} aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className={styles.opcionTexto}>
                  <b>{p.label}</b>
                  <span>{p.ayuda}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className={styles.grupoOpciones}>
          <legend className={styles.etiqueta}>Si no subiste logo</legend>
          <div className={styles.opciones}>
            {INSIGNIAS.map((i) => (
              <label key={i.key} className={styles.opcion}>
                <input type="radio" name="insignia" value={i.key} checked={pagina.insignia === i.key} onChange={() => setPagina({ insignia: i.key })} />
                <span className={`${styles.insignia} ${i.key === 'iniciales' ? styles.insigniaIniciales : ''}`} aria-hidden="true">
                  {i.key === 'iniciales' ? iniciales(nombre) : <Picto nombre={categoria} size={22} />}
                </span>
                <span className={styles.opcionTexto}>
                  <b>{i.label}</b>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </section>
  );
}
