'use client';

import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import Icono from '@/components/ui/Icono';
import { useDictado } from './useDictado';
import styles from './chat.module.css';

const ALTO_MAX = 160;

// Donde se le escribe (o se le habla) a Milo. ref: { completar(texto), enfocar() }
export default function Escribir({ ref, onEnviar, ocupado = false, placeholder = 'Contale qué pasó…', grande = false }) {
  const [texto, setTexto] = useState('');
  const campo = useRef(null);

  const enviar = (valor, porVoz = false) => {
    const limpio = valor.trim();
    if (!limpio || ocupado) return;
    onEnviar(limpio, { porVoz });
    setTexto('');
  };

  const dictado = useDictado({ onTexto: setTexto, onFin: (t) => enviar(t, true) });

  useEffect(() => {
    const el = campo.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, ALTO_MAX)}px`;
  }, [texto]);

  useImperativeHandle(ref, () => ({
    enfocar: () => campo.current?.focus(),
    completar: (valor) => {
      setTexto(valor);
      requestAnimationFrame(() => {
        campo.current?.focus();
        campo.current?.setSelectionRange(valor.length, valor.length);
      });
    },
  }), []);

  return (
    <div>
      <form
        className={`${styles.escribir} ${grande ? styles.escribirGrande : ''} ${dictado.escuchando ? styles.oyendo : ''}`}
        onSubmit={(e) => {
          e.preventDefault();
          enviar(texto);
        }}
      >
        <textarea
          ref={campo}
          rows={1}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              enviar(texto);
            }
          }}
          placeholder={dictado.escuchando ? 'Te escucho…' : placeholder}
          aria-label="Mensaje para Milo"
        />
        {dictado.soportado && (
          <button
            type="button"
            className={styles.microfono}
            onClick={dictado.alternar}
            disabled={ocupado}
            aria-pressed={dictado.escuchando}
            aria-label={dictado.escuchando ? 'Dejar de escuchar' : 'Hablarle a Milo'}
            title={dictado.escuchando ? 'Dejar de escuchar' : 'Hablarle a Milo'}
          >
            <Icono nombre={dictado.escuchando ? 'stop' : 'mic'} size={20} />
          </button>
        )}
        <button type="submit" className={styles.enviar} disabled={!texto.trim() || ocupado} aria-label="Enviar">
          <Icono nombre="arrowUp" size={20} strokeWidth={2.4} />
        </button>
      </form>
      {dictado.error && <p className={styles.errorVoz} role="alert">{dictado.error}</p>}
    </div>
  );
}
