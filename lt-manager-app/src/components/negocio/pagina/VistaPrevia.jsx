'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Icono from '@/components/ui/Icono';
import e from '../EditorPagina.module.css';

// La página real del negocio dentro de un marco de celular o de compu.
// Carga /reservar/<id>?previa=1 y le manda el borrador por mensaje cada vez
// que cambia: el dueño ve lo que verá su cliente antes de guardar.
const DISPOSITIVOS = {
  celular: { ancho: 390, alto: 844, label: 'Celular' },
  compu: { ancho: 1280, alto: 800, label: 'Compu' },
};
const BISEL = 10;

const temaDelPanel = () => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

export default function VistaPrevia({ negocioId, borrador, onCerrar }) {
  const marcoRef = useRef(null);
  const iframeRef = useRef(null);
  const borradorRef = useRef(borrador);
  const [dispositivo, setDispositivo] = useState('celular');
  const [tema, setTema] = useState(null);
  const [caja, setCaja] = useState({ ancho: 0, alto: 0 });
  const [lista, setLista] = useState(false);

  useEffect(() => {
    setTema(temaDelPanel());
  }, []);

  // El marco se adapta al lugar disponible (cambia con la ventana).
  useEffect(() => {
    const el = marcoRef.current;
    if (!el) return undefined;
    const obs = new ResizeObserver(([entrada]) => {
      const { width, height } = entrada.contentRect;
      setCaja({ ancho: width, alto: height });
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const enviar = useCallback(() => {
    const ventana = iframeRef.current?.contentWindow;
    if (ventana && borradorRef.current) {
      ventana.postMessage({ tipo: 'bt-previa', ...borradorRef.current }, window.location.origin);
    }
  }, []);

  const aplicarTema = useCallback((t) => {
    const doc = iframeRef.current?.contentDocument;
    if (doc && t) doc.documentElement.setAttribute('data-theme', t);
  }, []);

  // La página avisa cuando está lista: recién ahí recibe el borrador.
  useEffect(() => {
    const recibir = (ev) => {
      if (ev.origin !== window.location.origin || ev.source !== iframeRef.current?.contentWindow) return;
      if (ev.data?.tipo !== 'bt-previa-lista') return;
      setLista(true);
      enviar();
      aplicarTema(tema);
    };
    window.addEventListener('message', recibir);
    return () => window.removeEventListener('message', recibir);
  }, [enviar, aplicarTema, tema]);

  // Mientras escribís, espera un instante y manda el borrador nuevo.
  useEffect(() => {
    borradorRef.current = borrador;
    const t = setTimeout(enviar, 150);
    return () => clearTimeout(t);
  }, [borrador, enviar]);

  useEffect(() => aplicarTema(tema), [tema, aplicarTema]);

  const d = DISPOSITIVOS[dispositivo];
  const esCelular = dispositivo === 'celular';
  const borde = esCelular ? BISEL * 2 : 2;
  const escala = caja.ancho
    ? Math.min(1, (caja.ancho - borde) / d.ancho, esCelular ? (caja.alto - borde) / d.alto : 1)
    : 0;
  // En la compu el marco ocupa todo el alto disponible.
  const alto = esCelular ? d.alto : Math.max(d.alto * 0.6, (caja.alto - borde) / (escala || 1));

  return (
    <div className={e.previa}>
      <div className={e.previaBarra}>
        <div className={e.segmento} role="radiogroup" aria-label="Tamaño de la vista previa">
          {Object.entries(DISPOSITIVOS).map(([key, x]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={dispositivo === key}
              className={e.segmentoBoton}
              onClick={() => setDispositivo(key)}
            >
              {x.label}
            </button>
          ))}
        </div>
        <div className={e.segmento} role="radiogroup" aria-label="Modo de color de la vista previa">
          {[
            ['light', 'Claro'],
            ['dark', 'Oscuro'],
          ].map(([key, label]) => (
            <button key={key} type="button" role="radio" aria-checked={tema === key} className={e.segmentoBoton} onClick={() => setTema(key)}>
              {label}
            </button>
          ))}
        </div>
        {onCerrar && (
          <button type="button" className={e.previaCerrar} onClick={onCerrar}>
            <Icono nombre="x" size={16} /> Volver a editar
          </button>
        )}
      </div>

      <div ref={marcoRef} className={e.escenario}>
        {escala > 0 && (
          <div
            className={`${e.dispositivo} ${esCelular ? e.celular : e.compu}`}
            style={{ width: d.ancho * escala + borde, height: alto * escala + borde }}
          >
            <iframe
              ref={iframeRef}
              className={e.marco}
              title="Vista previa de tu página"
              src={`/reservar/${negocioId}?previa=1`}
              style={{ width: d.ancho, height: alto, transform: `scale(${escala})` }}
            />
            {!lista && <span className={e.cargandoPrevia}>Cargando la vista previa…</span>}
          </div>
        )}
      </div>

      <p className={e.previaNota}>Se actualiza mientras escribís. Tus clientes ven los cambios cuando guardás.</p>
    </div>
  );
}
