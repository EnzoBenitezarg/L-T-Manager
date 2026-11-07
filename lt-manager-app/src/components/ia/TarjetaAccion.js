'use client';

import { useState } from 'react';
import Icono from '@/components/ui/Icono';
import styles from './TarjetaAccion.module.css';

const ICONO_POR_OBJETIVO = {
  cliente: 'user',
  servicio: 'scissors',
  producto: 'package',
  turno: 'calendar',
  gasto: 'receipt',
};

const ETIQUETA_NIVEL = {
  CONFIRMAR: 'Revisá y aplicá',
  CONFIRMAR_FUERTE: 'Cambio sensible',
};

function valorLegible(valor) {
  if (valor === null || valor === undefined || valor === '') return '—';
  if (Array.isArray(valor)) return valor.join(', ');
  return String(valor);
}

/**
 * Propuesta de acción de la IA: muestra qué se va a tocar, con el antes y el
 * después, y pide confirmación explícita. Nunca ejecuta por su cuenta: el
 * padre hace el POST a /api/ia/accion cuando el usuario aprueba.
 */
export default function TarjetaAccion({ propuesta, estado, onAprobar, onRechazar }) {
  const [confirmando, setConfirmando] = useState(false);
  const [desplegado, setDesplegado] = useState(true);

  const fase = estado?.fase || 'pendiente';
  const fuerte = propuesta.nivel === 'CONFIRMAR_FUERTE';
  const esperando = fase === 'pendiente' || fase === 'ejecutando';
  const cerrado = fase !== 'pendiente' && fase !== 'ejecutando';

  function alAprobar() {
    if (fuerte && !confirmando) {
      setConfirmando(true);
      return;
    }
    onAprobar();
  }

  function alRechazar() {
    setConfirmando(false);
    onRechazar();
  }

  const filas = propuesta.objetivo && propuesta.cambios?.length
    ? propuesta.cambios.map((c) => ({ etiqueta: c.etiqueta, antes: c.antes, despues: c.despues }))
    : (propuesta.detalle || []).map((d) => ({ etiqueta: d.etiqueta, antes: null, despues: d.valor }));

  const clases = [styles.tarjeta, styles[`fase_${fase}`] || '', fuerte ? styles.fuerte : '']
    .filter(Boolean)
    .join(' ');

  return (
    <section className={clases} aria-label={`Propuesta: ${propuesta.verbo}`}>
      <header className={styles.cabecera}>
        <span className={styles.icono}>
          <Icono nombre={ICONO_POR_OBJETIVO[propuesta.objetivo] || 'zap'} size={15} />
        </span>
        <div className={styles.titulos}>
          <span className={styles.verbo}>{propuesta.verbo}</span>
          {propuesta.entidad && <span className={styles.entidad}>{propuesta.entidad}</span>}
        </div>
        {esperando && (
          <span className={fuerte ? styles.badgeFuerte : styles.badgeNormal}>
            <Icono nombre={fuerte ? 'alert' : 'check'} size={11} />
            {ETIQUETA_NIVEL[propuesta.nivel] || 'Revisá'}
          </span>
        )}
      </header>

      {!cerrado && filas.length > 0 && (
        <>
          <button
            type="button"
            className={styles.desplegar}
            onClick={() => setDesplegado((v) => !v)}
            aria-expanded={desplegado}
          >
            {desplegado ? 'Ocultar detalle' : `Ver ${filas.length} ${filas.length === 1 ? 'cambio' : 'cambios'}`}
            <Icono nombre={desplegado ? 'chevronDown' : 'chevronRight'} size={13} />
          </button>

          {desplegado && (
            <dl className={styles.filas}>
              {filas.map((f) => (
                <div className={styles.fila} key={f.etiqueta}>
                  <dt className={styles.etiqueta}>{f.etiqueta}</dt>
                  <dd className={styles.valores}>
                    {f.antes !== null && f.antes !== undefined && (
                      <span className={styles.antes}>{valorLegible(f.antes)}</span>
                    )}
                    {f.antes !== null && f.antes !== undefined && f.despues !== null && f.despues !== undefined && (
                      <Icono nombre="arrowRight" size={12} />
                    )}
                    <span className={styles.despues}>{valorLegible(f.despues)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </>
      )}

      {estado?.mensaje && <p className={styles.mensaje}>{estado.mensaje}</p>}

      {esperando ? (
        <div className={styles.acciones}>
          <button type="button" className={styles.btnRechazar} onClick={alRechazar} disabled={fase === 'ejecutando'}>
            Descartar
          </button>
          <button
            type="button"
            className={styles.btnAplicar}
            onClick={alAprobar}
            disabled={fase === 'ejecutando'}
          >
            <Icono nombre={fase === 'ejecutando' ? 'refresh' : 'check'} size={14} />
            {fase === 'ejecutando'
              ? 'Aplicando…'
              : fuerte && confirmando
                ? 'Sí, aplicar el cambio'
                : fuerte
                  ? 'Revisar y aplicar'
                  : 'Aplicar'}
          </button>
        </div>
      ) : (
        <p className={`${styles.cierre} ${styles[`cierre_${fase}`] || ''}`}>
          <Icono nombre={fase === 'aplicada' ? 'check' : fase === 'rechazada' ? 'x' : 'alert'} size={13} />
          {fase === 'aplicada'
            ? 'Listo, ya está aplicado.'
            : fase === 'rechazada'
              ? 'Descartado. No se hizo ningún cambio.'
              : estado?.mensaje || 'No se pudo aplicar.'}
        </p>
      )}
    </section>
  );
}
