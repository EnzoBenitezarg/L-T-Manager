'use client';

import Icono from '@/components/ui/Icono';
import styles from './chat.module.css';

// Mensajes que Milo dejó escritos. No se mandan solos: cada botón abre WhatsApp
// con el texto puesto y el dueño lo envía desde su teléfono.
export default function MensajesListos({ lista }) {
  if (!Array.isArray(lista) || !lista.length) return null;
  return (
    <ul className={styles.listos} aria-label="Mensajes listos para enviar">
      {lista.map((m) => (
        <li key={m.id} className={styles.listo}>
          <div className={styles.listoCabeza}>
            <strong>{m.cliente}</strong>
            {m.link ? (
              <a className={styles.listoBoton} href={m.link} target="_blank" rel="noopener noreferrer">
                <Icono nombre="whatsapp" size={16} /> Abrir WhatsApp
              </a>
            ) : (
              <span className={styles.listoSin}>Sin teléfono cargado</span>
            )}
          </div>
          <p className={styles.listoTexto}>{m.texto}</p>
        </li>
      ))}
    </ul>
  );
}
