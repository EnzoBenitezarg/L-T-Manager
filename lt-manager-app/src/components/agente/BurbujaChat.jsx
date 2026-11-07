'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './burbuja.module.css';

const SUGERENCIAS_POR_DEFECTO = ['Qué podés hacer', 'Andá a turnos', 'Cargá 5 clientes'];

export default function BurbujaChat({
  mensajes,
  onEnviar,
  onCerrar,
  estilo,
  pensando = false,
  esperando = false,
  progreso = { actual: 0, total: 0 },
  onSiguiente,
  onTerminar,
  onOcultar,
  confirmacion = null,
  onConfirmar,
  onCancelar,
  deshacer = false,
  onDeshacer,
  sugerencias = SUGERENCIAS_POR_DEFECTO,
  cuota = null,
  pendientes = null,
  onIr,
}) {
  const [texto, setTexto] = useState('');
  const inputRef = useRef(null);
  const listaRef = useRef(null);
  const siguienteRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (esperando) siguienteRef.current?.focus();
  }, [esperando]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onCerrar();
      if (e.key === 'Enter' && esperando) {
        const tag = document.activeElement?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          onSiguiente?.();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCerrar, esperando, onSiguiente]);

  useEffect(() => {
    if (listaRef.current) listaRef.current.scrollTop = listaRef.current.scrollHeight;
  }, [mensajes]);

  const enviar = (valor) => {
    const limpio = (valor ?? texto).trim();
    if (!limpio) return;
    onEnviar(limpio);
    setTexto('');
  };

  return (
    <section className={styles.burbuja} style={estilo} role="dialog" aria-label="Chat con B&T">
      <header className={styles.head}>
        <span className={styles.titulo}>B&amp;T</span>
        <div className={styles.headAcciones}>
          <button type="button" className={styles.ocultar} onClick={onOcultar}>
            Ocultar
          </button>
          <button type="button" className={styles.cerrar} onClick={onCerrar} aria-label="Cerrar chat">
            ×
          </button>
        </div>
      </header>

      <div className={styles.hilo} ref={listaRef} aria-live="polite">
        {mensajes.length === 0 && (
          <p className={styles.vacio}>
            Decime qué querés hacer y lo hago. Puedo abrir pantallas y tocar botones.
          </p>
        )}
        {mensajes.map((m, i) => (
          <p key={`${m.de}-${i}`} className={m.de === 'usuario' ? styles.usuario : styles.agente}>
            {m.texto}
          </p>
        ))}
        {pensando && (
          <p className={styles.pensando} aria-label="Pensando">
            <span />
            <span />
            <span />
          </p>
        )}
      </div>

      {confirmacion && (
        <div className={styles.confirmar}>
          <p className={styles.confirmarTexto}>
            Voy a cargar {confirmacion.cantidad} {confirmacion.entidad}s. ¿Dale?
          </p>
          <div className={styles.pasoBotones}>
            <button type="button" className={styles.terminar} onClick={onCancelar}>
              Cancelar
            </button>
            <button type="button" className={styles.siguiente} onClick={onConfirmar}>
              Sí, cargar
            </button>
          </div>
        </div>
      )}

      {pendientes && (pendientes.turnos > 0 || pendientes.deudas > 0 || pendientes.stock > 0) &&
        !esperando &&
        !confirmacion && (
          <div className={styles.bandeja} aria-label="Pendientes de hoy">
            {pendientes.turnos > 0 && (
              <button type="button" onClick={() => onIr?.('nav/turnos')}>
                {pendientes.turnos} turnos hoy
              </button>
            )}
            {pendientes.deudas > 0 && (
              <button type="button" onClick={() => onIr?.('nav/cobros')}>
                {pendientes.deudas} deudas
              </button>
            )}
            {pendientes.stock > 0 && (
              <button type="button" onClick={() => onIr?.('nav/productos')}>
                {pendientes.stock} con stock bajo
              </button>
            )}
          </div>
        )}

      {esperando && (
        <div className={styles.paso}>
          <span className={styles.pasoTexto}>
            Paso {progreso.actual} de {progreso.total}
          </span>
          <div className={styles.pasoBotones}>
            <button type="button" className={styles.terminar} onClick={onTerminar}>
              Terminar
            </button>
            <button type="button" className={styles.siguiente} onClick={onSiguiente} ref={siguienteRef}>
              Siguiente
            </button>
          </div>
        </div>
      )}

      {deshacer && !esperando && !confirmacion && (
        <div className={styles.deshacerBarra}>
          <span>Se cargó recién.</span>
          <button type="button" className={styles.deshacer} onClick={onDeshacer}>
            Deshacer
          </button>
        </div>
      )}

      {mensajes.length === 0 && !pensando && (
        <div className={styles.sugerencias}>
          {sugerencias.map((s) => (
            <button key={s} type="button" onClick={() => enviar(s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          enviar();
        }}
      >
        <input
          ref={inputRef}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={esperando ? 'Leé y tocá Siguiente' : pensando ? 'Pensando…' : 'Pedime algo…'}
          aria-label="Pedido para B&T"
          autoComplete="off"
          disabled={pensando || esperando}
        />
        <button type="submit" aria-label="Enviar" disabled={pensando || esperando}>
          ↑
        </button>
      </form>

      {cuota && (
        <p className={styles.cuota}>
          Te quedan {cuota.restantes} de {cuota.limite} consultas este mes.
        </p>
      )}

      <p className={styles.aviso}>Soy una IA. Revisá lo importante antes de usarlo.</p>
    </section>
  );
}
