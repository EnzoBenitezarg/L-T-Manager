'use client';

import { useState } from 'react';
import { CATEGORIAS, CATEGORIAS_PARA_ALTA, infoRubro, rubrosDeCategoria, rubrosParaElegir } from '@/lib/rubros';
import Icono from '@/components/ui/Icono';
import styles from './SelectorRubro.module.css';

// Elegir rubro en dos toques: primero la categoría, después el rubro.
// Con 40 rubros, una sola grilla sería una pared de botones.
// Con `soloRubros` (resultado de una búsqueda) muestra esa lista sin categorías.
// Con `paraAlta` (crear cuenta o negocio) esconde los rubros en pausa.
export default function SelectorRubro({ value, onChange, conDescripcion = false, nombre = 'rubro', soloRubros, paraAlta = false }) {
  const categorias = paraAlta ? CATEGORIAS_PARA_ALTA : CATEGORIAS;
  const deCategoria = paraAlta ? rubrosParaElegir : rubrosDeCategoria;
  const [categoria, setCategoria] = useState(() => infoRubro(value).categoria);
  const rubros = soloRubros || deCategoria(categoria);

  return (
    <div className={styles.raiz}>
      {!soloRubros && (
      <div className={styles.categorias} role="group" aria-label="Categoría">
        {categorias.map((c) => {
          const activa = c.key === categoria;
          const tieneElegido = infoRubro(value).categoria === c.key;
          return (
            <button
              key={c.key}
              type="button"
              aria-pressed={activa}
              className={`${styles.categoria} ${activa ? styles.categoriaActiva : ''}`}
              onClick={() => setCategoria(c.key)}
            >
              {c.label}
              {tieneElegido && !activa && <span className={styles.marca} aria-label="(tu rubro está acá)" />}
            </button>
          );
        })}
      </div>
      )}

      <div className={`${styles.rubros} ${conDescripcion ? styles.conDesc : ''}`} role="radiogroup" aria-label="Rubro">
        {rubros.map((r) => {
          const elegido = r.key === value;
          return (
            <label key={r.key} className={`${styles.rubro} ${elegido ? styles.rubroElegido : ''}`}>
              <input
                type="radio"
                name={nombre}
                value={r.key}
                checked={elegido}
                onChange={() => onChange(r.key)}
                className={styles.oculto}
              />
              <span className={styles.icono} aria-hidden="true">
                <Icono nombre={elegido ? 'check' : r.icono} size={16} />
              </span>
              <span className={styles.texto}>
                <span className={styles.nombre}>{r.label}</span>
                {conDescripcion && <span className={styles.desc}>{r.desc}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
