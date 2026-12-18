'use client';

import { useState } from 'react';
import styles from './AvisoEmail.module.css';

// Aviso para cuentas que todavía no confirmaron el email.
export default function AvisoEmail({ email }) {
  const [estado, setEstado] = useState({ cargando: false, mensaje: '', link: '' });

  async function reenviar() {
    setEstado({ cargando: true, mensaje: '', link: '' });
    try {
      const res = await fetch('/api/auth/verificar/reenviar', { method: 'POST' });
      const data = await res.json();
      const mensaje = res.ok ? (data.link ? 'Modo local:' : 'Link enviado. Revisá tu correo.') : data.error;
      setEstado({ cargando: false, mensaje, link: data.link || '' });
    } catch {
      setEstado({ cargando: false, mensaje: 'Sin conexión. Probá de nuevo.', link: '' });
    }
  }

  return (
    <div className={styles.aviso}>
      <span>
        Confirmá tu email <strong>{email}</strong> con el link que te mandamos.
      </span>
      <span role="status">
        {estado.mensaje} {estado.link && <a href={estado.link}>Abrir el link</a>}
      </span>
      <button type="button" className={styles.boton} onClick={reenviar} disabled={estado.cargando}>
        {estado.cargando ? 'Mandando…' : 'Reenviar el link'}
      </button>
    </div>
  );
}
