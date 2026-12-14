'use client';

import Picto from '@/components/ui/Picto';
import { MAX_SELLOS, sellosParaCategoria } from '@/lib/sellos';
import h from '../HorariosReservas.module.css';
import styles from '../TuPagina.module.css';

// Sellos: lo que tus clientes quieren saber antes de ir. Los de tu rubro van primero.
export default function EditorSellos({ elegidos, categoria, onChange }) {
  const lleno = elegidos.length >= MAX_SELLOS;
  const alternar = (key) => onChange(elegidos.includes(key) ? elegidos.filter((k) => k !== key) : [...elegidos, key]);

  return (
    <section className={h.bloque} aria-labelledby="tp-sellos">
      <div className={h.fila}>
        <div className={h.filaTexto}>
          <h2 className={h.titulo} id="tp-sellos">Lo que ofrecés</h2>
          <p className={h.ayuda}>Respuestas de un vistazo: medios de pago, envíos, factura, accesibilidad. Elegí hasta {MAX_SELLOS}.</p>
        </div>
        <span className={styles.contador}>{elegidos.length}/{MAX_SELLOS}</span>
      </div>
      <div className={styles.sellos}>
        {sellosParaCategoria(categoria).map((s) => {
          const activo = elegidos.includes(s.key);
          return (
            <label key={s.key} className={`${styles.sello} ${!activo && lleno ? styles.opcionApagada : ''}`}>
              <input type="checkbox" checked={activo} disabled={!activo && lleno} onChange={() => alternar(s.key)} />
              <Picto nombre={s.picto} size={20} />
              <span>{s.label}</span>
            </label>
          );
        })}
      </div>
    </section>
  );
}
