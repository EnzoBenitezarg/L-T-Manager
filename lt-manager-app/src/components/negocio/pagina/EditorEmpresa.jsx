'use client';

import { CONDICIONES_IVA, cuitValido } from '@/lib/paginaNegocio';
import h from '../HorariosReservas.module.css';
import styles from '../TuPagina.module.css';

// Aviso destacado y datos fiscales. Lo de empresa es opcional: a una distribuidora
// o un estudio le suma confianza; a una barbería de barrio le alcanza con dejarlo vacío.
export default function EditorEmpresa({ aviso, empresa, onAviso, onEmpresa, esEmpresa }) {
  const cuitEscrito = (empresa.cuit || '').replace(/\D/g, '');
  const cuitMal = cuitEscrito.length > 0 && !cuitValido(cuitEscrito);
  const d = new Date();
  const hoy = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  return (
    <>
      <section className={h.bloque} aria-labelledby="tp-aviso">
        <h2 className={h.titulo} id="tp-aviso">Aviso destacado</h2>
        <p className={h.ayuda}>Sale arriba de todo. Ideal para vacaciones, feriados o una promo. Con fecha, se saca solo.</p>
        <div className={styles.grilla}>
          <label className={`${styles.campo} ${styles.campoAncho}`}>
            <span className={styles.etiqueta}>Texto</span>
            <input className={styles.input} value={aviso.texto} maxLength={160} onChange={(e) => onAviso({ ...aviso, texto: e.target.value })} placeholder="Ej: Cerramos por vacaciones del 2 al 10 de enero" />
          </label>
          <label className={styles.campo}>
            <span className={styles.etiqueta}>Mostrar hasta (opcional)</span>
            <input className={styles.input} type="date" min={hoy} value={aviso.hasta} onChange={(e) => onAviso({ ...aviso, hasta: e.target.value })} />
          </label>
        </div>
      </section>

      <details className={`${h.bloque} ${styles.desplegable}`} open={esEmpresa || !!(empresa.razonSocial || empresa.cuit)}>
        <summary>
          <span className={h.titulo}>Datos de la empresa</span>
          <span className={h.ayuda}>Razón social, CUIT e IVA. Para quien te compra con factura.</span>
        </summary>
        <div className={styles.grilla}>
          <label className={styles.campo}>
            <span className={styles.etiqueta}>Razón social</span>
            <input className={styles.input} value={empresa.razonSocial} maxLength={120} onChange={(e) => onEmpresa({ ...empresa, razonSocial: e.target.value })} placeholder="Ej: Distribuidora Norte S.R.L." />
          </label>
          <label className={styles.campo}>
            <span className={styles.etiqueta}>CUIT</span>
            <input
              className={styles.input}
              value={empresa.cuit}
              inputMode="numeric"
              maxLength={13}
              onChange={(e) => onEmpresa({ ...empresa, cuit: e.target.value })}
              placeholder="30-12345678-9"
              aria-invalid={cuitMal}
              aria-describedby="tp-cuit-ayuda"
            />
            <span id="tp-cuit-ayuda" className={cuitMal ? styles.campoError : styles.campoAyuda}>
              {cuitMal ? 'Ese CUIT no es válido: revisá los 11 números.' : 'Se valida el dígito verificador.'}
            </span>
          </label>
          <label className={styles.campo}>
            <span className={styles.etiqueta}>Condición frente al IVA</span>
            <select className={h.select} value={empresa.iva} onChange={(e) => onEmpresa({ ...empresa, iva: e.target.value })}>
              <option value="">Sin indicar</option>
              {CONDICIONES_IVA.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
      </details>
    </>
  );
}
