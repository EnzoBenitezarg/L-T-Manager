'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const PAUSA_MS = 1500;

const ERRORES = {
  'not-allowed': 'El navegador no dio permiso para usar el micrófono.',
  'service-not-allowed': 'El navegador no dio permiso para usar el micrófono.',
  network: 'El dictado no respondió. Probá otra vez.',
};

// Dictado por voz: muestra lo que entiende y avisa cuando la persona hace una pausa.
export function useDictado({ onTexto, onFin }) {
  const [soportado, setSoportado] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [error, setError] = useState('');
  const rec = useRef(null);
  const pausa = useRef(null);
  const avisar = useRef({ onTexto, onFin });

  useEffect(() => {
    avisar.current = { onTexto, onFin };
  });

  useEffect(() => {
    setSoportado(!!(window.SpeechRecognition || window.webkitSpeechRecognition));
    return () => {
      clearTimeout(pausa.current);
      rec.current?.abort();
    };
  }, []);

  const parar = useCallback(() => {
    clearTimeout(pausa.current);
    rec.current?.stop();
  }, []);

  const empezar = useCallback(() => {
    const Reconocedor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Reconocedor) return;
    setError('');
    window.speechSynthesis?.cancel();

    const r = new Reconocedor();
    r.lang = 'es-AR';
    r.continuous = true;
    r.interimResults = true;
    let firme = '';

    r.onresult = (ev) => {
      let parcial = '';
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        const trozo = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) firme += trozo;
        else parcial += trozo;
      }
      const texto = (firme + parcial).trim();
      avisar.current.onTexto(texto);
      clearTimeout(pausa.current);
      pausa.current = setTimeout(() => {
        r.stop();
        if (texto) avisar.current.onFin(texto);
      }, PAUSA_MS);
    };
    r.onerror = (ev) => {
      if (ev.error === 'no-speech' || ev.error === 'aborted') return;
      setError(ERRORES[ev.error] || 'No pude escucharte. Probá otra vez.');
    };
    r.onend = () => setEscuchando(false);

    rec.current = r;
    try {
      r.start();
      setEscuchando(true);
    } catch {
      setError('No pude encender el micrófono.');
    }
  }, []);

  return { soportado, escuchando, error, alternar: escuchando ? parar : empezar };
}

export function leerEnVozAlta(texto) {
  const voz = window.speechSynthesis;
  const limpio = String(texto || '').replace(/[*_`~>#|[\]()]/g, '').replace(/\s+/g, ' ').trim();
  if (!voz || !limpio) return;
  voz.cancel();
  const enEspaniol = voz.getVoices().find((v) => /^es[-_]/.test(v.lang));
  // Los navegadores cortan las lecturas largas: se manda de a partes.
  for (let i = 0; i < limpio.length; i += 300) {
    const parte = new SpeechSynthesisUtterance(limpio.slice(i, i + 300));
    parte.lang = 'es-AR';
    if (enEspaniol) parte.voice = enEspaniol;
    voz.speak(parte);
  }
}
