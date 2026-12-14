'use client';

import { useState } from 'react';
import Icono from '@/components/ui/Icono';
import { linkWhatsapp, mensajePresupuesto } from '@/lib/paginaNegocio';
import styles from './negocio.module.css';

const CUANDO = ['Lo antes posible', 'Esta semana', 'Este mes', 'Sin apuro'];

// Para oficios, profesionales y empresas de servicios: el cliente cuenta qué
// necesita y el pedido llega por WhatsApp, listo para responder con un precio.
export default function Presupuesto({ datos, nombreGuardado, onNombre }) {
  const [elegidos, setElegidos] = useState([]);
  const [detalle, setDetalle] = useState('');
  const [zona, setZona] = useState('');
  const [cuando, setCuando] = useState(CUANDO[0]);
  const nombre = nombreGuardado;
  const { servicios, pagina } = datos;

  const mensaje = mensajePresupuesto({
    negocio: datos.negocio.nombre,
    servicios: servicios.filter((s) => elegidos.includes(s.id)).map((s) => s.nombre),
    detalle: detalle.trim(),
    nombre: nombre.trim(),
    zona: zona.trim(),
    cuando,
  });
  const link = linkWhatsapp(pagina.whatsapp, mensaje);
  const listo = detalle.trim().length >= 10 && nombre.trim().length >= 2;

  return (
    <form className={styles.presupuesto} onSubmit={(e) => e.preventDefault()}>
      {servicios.length > 0 && (
        <fieldset className={styles.grupo}>
          <legend>¿Sobre qué es? (podés marcar varios)</legend>
          <div className={styles.chips}>
            {servicios.map((s) => {
              const activo = elegidos.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={activo}
                  className={`${styles.chip} ${activo ? styles.chipActivo : ''}`}
                  onClick={() => setElegidos((x) => (activo ? x.filter((i) => i !== s.id) : [...x, s.id]))}
                >
                  {activo && <Icono nombre="check" size={14} />}
                  {s.nombre}
                  {s.precio > 0 && <span className={styles.chipExtra}>desde {new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(s.precio)}</span>}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <label className={styles.campo}>
        <span>Contanos qué necesitás</span>
        <textarea
          rows={4}
          value={detalle}
          onChange={(e) => setDetalle(e.target.value)}
          maxLength={800}
          placeholder="Ej: Pintar un departamento de 2 ambientes, unos 45 m². Las paredes tienen algo de humedad."
          required
          minLength={10}
        />
      </label>
      <div className={styles.dosCampos}>
        <label className={styles.campo}>
          <span>Zona</span>
          <input value={zona} onChange={(e) => setZona(e.target.value)} maxLength={80} placeholder="Ej: Caballito" />
        </label>
        <label className={styles.campo}>
          <span>¿Para cuándo?</span>
          <select value={cuando} onChange={(e) => setCuando(e.target.value)}>
            {CUANDO.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <label className={styles.campo}>
        <span>Tu nombre</span>
        <input value={nombre} onChange={(e) => onNombre(e.target.value)} autoComplete="name" maxLength={80} placeholder="Ej: Juana Pérez" required />
      </label>

      {link ? (
        <a
          className={`${styles.botonWa} ${!listo ? styles.botonApagado : ''}`}
          href={listo ? link : undefined}
          target="_blank"
          rel="noreferrer"
          aria-disabled={!listo}
          onClick={(e) => {
            if (!listo) {
              e.preventDefault();
              e.currentTarget.closest('form')?.querySelector('textarea:invalid, input:invalid')?.focus();
            }
          }}
        >
          <Icono nombre="whatsapp" size={20} /> Pedir presupuesto por WhatsApp
        </a>
      ) : (
        <p className={styles.aviso}>Este negocio todavía no cargó su WhatsApp para recibir pedidos.</p>
      )}
      <p className={styles.notaChica}>Se abre WhatsApp con tu pedido escrito. Respondés fotos o dudas ahí mismo.</p>
    </form>
  );
}
