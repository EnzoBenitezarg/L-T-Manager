'use client';

import { useState } from 'react';
import Link from 'next/link';
import Icono from '@/components/ui/Icono';
import { pesos, fechaLarga, enlacesCalendario } from './utilidades';
import styles from './negocio.module.css';

// Resumen del turno recién tomado, con calendario y link para cambiarlo.
export default function Exito({ confirmada, direccion, onOtro }) {
  const [copiado, setCopiado] = useState(false);
  const cal = enlacesCalendario({ ...confirmada, direccion });

  function copiar() {
    navigator.clipboard?.writeText(confirmada.confirmarUrl);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1800);
  }

  return (
    <div className={styles.exito}>
      <span className={styles.exitoIcono} aria-hidden="true"><Icono nombre="check" size={28} /></span>
      <h1 className={styles.exitoTitulo}>Listo, tenés turno</h1>
      <p className={styles.exitoBajada}>
        Te esperamos en <b>{confirmada.negocio}</b>
        {confirmada.profesional ? <> con <b>{confirmada.profesional}</b></> : null}.
      </p>

      <dl className={styles.exitoDatos}>
        <div>
          <dt>Cuándo</dt>
          <dd>{fechaLarga(confirmada.fecha)}, {confirmada.hora} h</dd>
        </div>
        <div>
          <dt>Qué</dt>
          <dd>{confirmada.servicio} ({confirmada.duracion} min)</dd>
        </div>
        <div>
          <dt>Precio</dt>
          <dd>{pesos(confirmada.precio)}</dd>
        </div>
        {confirmada.senia > 0 && (
          <div>
            <dt>Seña</dt>
            <dd>{pesos(confirmada.senia)} por {confirmada.seniaMetodo?.toLowerCase()}. El negocio te pasa los datos.</dd>
          </div>
        )}
        {direccion && (
          <div>
            <dt>Dónde</dt>
            <dd>{direccion}</dd>
          </div>
        )}
      </dl>

      <div className={styles.exitoAcciones}>
        <a className={styles.botonPrincipal} href={cal.google} target="_blank" rel="noreferrer">
          <Icono nombre="calendar" size={18} /> Agregar a Google Calendar
        </a>
        <a className={styles.botonSecundario} href={`data:text/calendar;charset=utf-8,${encodeURIComponent(cal.ics)}`} download={`turno-${confirmada.fecha}.ics`}>
          <Icono nombre="download" size={18} /> iPhone u Outlook
        </a>
      </div>

      {confirmada.confirmarUrl && (
        <div className={styles.linkCaja}>
          <p>Con este link confirmás, cambiás el horario o cancelás:</p>
          <div className={styles.linkFila}>
            <a href={confirmada.confirmarUrl} className={styles.linkTexto}>{confirmada.confirmarUrl.replace(/^https?:\/\//, '')}</a>
            <button type="button" className={styles.botonSecundario} onClick={copiar}>
              <Icono nombre={copiado ? 'check' : 'copy'} size={16} /> {copiado ? 'Copiado' : 'Copiar'}
            </button>
          </div>
        </div>
      )}

      <div className={styles.exitoPie}>
        {confirmada.vinculado ? (
          <Link href="/cuenta" className={styles.enlace}>Ver mis reservas</Link>
        ) : (
          <Link href="/registro?tipo=CLIENTE" className={styles.enlace}>Crear cuenta para ver mis turnos</Link>
        )}
        <button type="button" className={styles.enlace} onClick={onOtro}>Reservar otro turno</button>
      </div>
    </div>
  );
}
