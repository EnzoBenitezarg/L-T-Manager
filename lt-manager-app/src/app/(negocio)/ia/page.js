'use client';

import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import Markdown from '@/components/ui/Markdown';
import Icono from '@/components/ui/Icono';
import Modal from '@/components/ui/Modal';
import AvisoIA from '@/components/negocio/AvisoIA';
import AIResultBadge from '@/components/negocio/AIResultBadge';
import TarjetaAccion from '@/components/ia/TarjetaAccion';
import { TEXTO_IA_LARGO } from '@/lib/iaTransparencia';
import styles from './page.module.css';

const STORAGE_HISTORIAL_KEY = 'lt_ia_historial';
const PAUSA_AUTO_ENVIO_MS = 1400;

const RECOGNIZER_SUPPORTED = typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
const TTS_SUPPORTED = typeof window !== 'undefined' && 'speechSynthesis' in window;

const EMPTY_MENSAJES = Object.freeze([]);

// Mapea el tipo de error del backend a un mensaje claro y accionable
const ERRORES_UI = {
  NO_NEGOCIO: { titulo: 'Sin negocio activo', detalle: 'Elegí un negocio desde "Mis negocios" y volvé a intentar.' },
  SIN_CONFIGURAR: { titulo: 'Asistente no configurado', detalle: 'Faltan las credenciales de Cloudflare en el archivo .env.' },
  REQ_INVALIDA: { titulo: 'Solicitud inválida', detalle: 'Hubo un problema con lo que enviaste. Volvé a intentar.' },
  SIN_MENSAJE: { titulo: 'Mensaje vacío', detalle: 'Escribí una pregunta antes de enviar.' },
  ERROR_CONTEXTO: { titulo: 'No pude leer tus datos', detalle: 'Hubo un error al acceder a la información de tu negocio. Intentá de nuevo en unos instantes.' },
  TIMEOUT: { titulo: 'El asistente se demoró', detalle: 'Tardó demasiado en responder. Probá con una pregunta más corta o reintentá.' },
  SIN_RED: { titulo: 'Sin conexión', detalle: 'No se pudo conectar con el servicio de IA. Comprobá tu internet e intentá de nuevo.' },
  CREDENCIALES_INVALIDAS: { titulo: 'Problema de configuración', detalle: 'Las credenciales de Cloudflare no son válidas. Revisá el token y el Account ID en .env.' },
  LÍMITE: { titulo: 'Límite alcanzado', detalle: 'Se usaron todas las solicitudes gratuitas de hoy. Volvé más tarde.' },
  ERROR_MODELO: { titulo: 'No pude procesar la pregunta', detalle: 'La IA falló al responder. Probá reformular tu pregunta.' },
  ERROR_SERVICIO: { titulo: 'Servicio con problemas', detalle: 'La IA está teniendo inconvenientes. Reintentá en unos minutos.' },
  RESPUESTA_CORRUPTA: { titulo: 'Respuesta corrupta', detalle: 'La respuesta llegó incompleta. Volvé a intentar.' },
  SIN_RESPUESTA: { titulo: 'Sin respuesta', detalle: 'La IA no generó contenido. Probá preguntar de otra forma.' },
};

function formatHora() {
  return new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
}

function nuevoId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return [Math.floor(Math.random() * 1e9), Date.now()].join('|');
}

function ahoraMs() {
  return new Date().getTime();
}

function formatFechaRelativa(ts) {
  const ref = ts || ahoraMs();
  const diff = ahoraMs() - ref;
  const enMin = Math.floor(diff / 60000);
  if (enMin < 60) return `hace ${Math.max(enMin, 1)} min`;
  const enHs = Math.floor(enMin / 60);
  if (enHs < 24) return `hace ${enHs} h`;
  return new Date(ref).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
}

// Texto plano listo para leer en voz alta (sin markdown ni bloques de WhatsApp)
function textoParaVoz(texto) {
  return String(texto || '')
    .replace(/\[MENSAJE WHATSAPP\][\s\S]*?\[\/MENSAJE WHATSAPP\]/g, '')
    .replace(/[*_`~>#|[\]()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extraerMensajeWhatsApp(texto) {
  const match = texto.match(/\[MENSAJE WHATSAPP\]\s*([\s\S]*?)\s*\[\/MENSAJE WHATSAPP\]/);
  return match ? match[1].trim() : null;
}

function limpiarTextoParaMostrar(texto) {
  return texto.replace(/\[MENSAJE WHATSAPP\][\s\S]*?\[\/MENSAJE WHATSAPP\]/, '').trim();
}

export default function AsistenteIA() {
  const [conversaciones, setConversaciones] = useState([]);
  const [idActiva, setIdActiva] = useState(null);
  const [input, setInput] = useState('');
  const [cargando, setCargando] = useState(false);
  const [historialAbierto, setHistorialAbierto] = useState(false);
  const chatRef = useRef(null);
  const inputRef = useRef(null);
  const [copiadoId, setCopiadoId] = useState(null);
  const [sugerencias, setSugerencias] = useState([]);
  const [esMac, setEsMac] = useState(false);

  // Modo voz
  const [modoVozAbierto, setModoVozAbierto] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [transcripto, setTranscripto] = useState('');
  const [leerRespuestas, setLeerRespuestas] = useState(false);
  const [soporteVoz, setSoporteVoz] = useState(null);
  const [vozError, setVozError] = useState(null);
  const [textoModal, setTextoModal] = useState('');
  const leerRef = useRef(false);
  const reintentosRef = useRef(0);

  const recRef = useRef(null);
  const acumuladoRef = useRef('');
  const pausaTimerRef = useRef(null);

  const conversacionActiva = useMemo(
    () => conversaciones.find((c) => c.id === idActiva) || null,
    [conversaciones, idActiva]
  );
  const mensajes = useMemo(
    () => (conversacionActiva ? conversacionActiva.mensajes : EMPTY_MENSAJES),
    [conversacionActiva]
  );

  function persistir(lista) {
    try {
      localStorage.setItem(STORAGE_HISTORIAL_KEY, JSON.stringify(lista));
    } catch {
      // se ignora si no se puede guardar
    }
  }

  // Cargar historial al montar
  useEffect(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_HISTORIAL_KEY);
      if (guardado) {
        const parsed = JSON.parse(guardado);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setConversaciones(parsed);
          setIdActiva(parsed[0].id);
          return;
        }
      }
    } catch {
      // localStorage no disponible
    }
    const id = nuevoId();
    const nueva = { id, titulo: 'Nueva consulta', creado: ahoraMs(), mensajes: [] };
    setConversaciones([nueva]);
    setIdActiva(id);
  }, []);

  // Detectar plataforma para mostrar el atajo correcto
  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      setEsMac(/Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent));
    }
  }, []);

  // Soporte de voz y efecto de las voces para TTS
  useEffect(() => {
    setSoporteVoz(RECOGNIZER_SUPPORTED);
    if (TTS_SUPPORTED) window.speechSynthesis.getVoices();
  }, []);

  // Limpieza al desmontar (micrófono + audio)
  useEffect(() => {
    return () => {
      if (pausaTimerRef.current) clearTimeout(pausaTimerRef.current);
      recRef.current?.abort?.();
      if (TTS_SUPPORTED) window.speechSynthesis.cancel();
    };
  }, []);

  // Cargar sugerencias dinamicas al montar
  useEffect(() => {
    fetch('/api/ia/sugerencias')
      .then((r) => r.json())
      .then((data) => {
        if (data?.sugerencias?.length) {
          setSugerencias(data.sugerencias);
        }
      })
      .catch(() => {});
  }, []);

  function nuevaConsulta() {
    const id = nuevoId();
    const nueva = { id, titulo: 'Nueva consulta', creado: ahoraMs(), mensajes: [] };
    const lista = [nueva, ...conversaciones].slice(0, 30);
    setConversaciones(lista);
    setIdActiva(id);
    persistir(lista);
    setInput('');
    setHistorialAbierto(false);
    inputRef.current?.focus();
  }

  function eliminarConversacion(id) {
    const lista = conversaciones.filter((c) => c.id !== id);
    let idSiguiente = idActiva;
    if (id === idActiva) {
      idSiguiente = lista[0]?.id || null;
      setIdActiva(idSiguiente);
      if (!idSiguiente) {
        const nId = nuevoId();
        const nueva = { id: nId, titulo: 'Nueva consulta', creado: ahoraMs(), mensajes: [] };
        lista.unshift(nueva);
        setIdActiva(nId);
      }
    }
    setConversaciones(lista);
    persistir(lista);
  }

  function seleccionar(id) {
    setIdActiva(id);
    setHistorialAbierto(false);
  }

  // Auto-scroll suave al final
  useEffect(() => {
    const chat = chatRef.current;
    if (!chat) return;
    chat.scrollTo({ top: chat.scrollHeight, behavior: mensajes.length > 0 ? 'smooth' : 'auto' });
  }, [mensajes, cargando]);

  // Auto-crecer el textarea mientras se escribe
  function handleInput(e) {
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 200) + 'px';
    setInput(el.value);
  }

  // Deriva un título a partir del primer mensaje del usuario
  function derivarTitulo(mensajesLista) {
    const primero = mensajesLista.find((m) => m.role === 'user');
    if (!primero) return 'Nueva consulta';
    const t = primero.content.trim();
    return t.length > 42 ? t.slice(0, 42) + '…' : t;
  }

  function actualizarConversacion(id, nuevaListaMensajes) {
    setConversaciones((prev) => {
      const lista = prev.map((c) =>
        c.id === id ? { ...c, mensajes: nuevaListaMensajes, titulo: derivarTitulo(nuevaListaMensajes), creado: ahoraMs() } : c
      );
      persistir(lista);
      return lista;
    });
  }

  // Actualiza sólo el estado de una tarjeta de acción, sin tocar el resto del chat.
  function actualizarEstadoAccion(idConv, idMsg, estado) {
    setConversaciones((prev) => {
      const lista = prev.map((c) => {
        if (c.id !== idConv) return c;
        return {
          ...c,
          mensajes: (c.mensajes || []).map((m) => (m.id === idMsg ? { ...m, accionEstado: estado } : m)),
        };
      });
      persistir(lista);
      return lista;
    });
  }

  async function aplicarAccion(convId, mensaje) {
    const propuesta = mensaje.accionPropuesta;
    if (!propuesta?.args) return;

    actualizarEstadoAccion(convId, mensaje.id, { fase: 'ejecutando' });

    try {
      const res = await fetch('/api/ia/accion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tool: propuesta.tool, args: propuesta.args, huella: propuesta.huella }),
      });
      const data = await res.json();

      if (res.ok && data.ok) {
        actualizarEstadoAccion(convId, mensaje.id, {
          fase: 'aplicada',
          mensaje: data.yaAplicada ? 'Esta acción ya se había aplicado antes.' : data.mensaje,
        });
        return;
      }

      // Un 409 significa que el registro cambió desde que se propuso: la
      // propuesta ya no sirve y reintentar no la arregla, hay que pedirla de nuevo.
      actualizarEstadoAccion(convId, mensaje.id, {
        fase: 'error',
        mensaje: data?.error || 'No se pudo aplicar la acción.',
      });
    } catch {
      actualizarEstadoAccion(convId, mensaje.id, {
        fase: 'error',
        mensaje: 'No pude conectarme con el servidor. Intentá de nuevo.',
      });
    }
  }

  function descartarAccion(convId, mensaje) {
    actualizarEstadoAccion(convId, mensaje.id, { fase: 'rechazada' });
  }

  async function enviar(mensaje, opciones = {}) {
    const { breve = false, hablar = false } = opciones;
    const texto = (mensaje || input).trim();
    if (!texto || cargando) return;

    const idActual = idActiva ?? nuevoId();
    const hora = formatHora();
    const listaMensajesBase = [...mensajes, { id: nuevoId(), role: 'user', content: texto, hora }];
    const existeConv = conversaciones.some((c) => c.id === idActual);

    if (!existeConv) {
      const nueva = { id: idActual, titulo: 'Nueva consulta', creado: ahoraMs(), mensajes: listaMensajesBase };
      const listaNueva = [nueva, ...conversaciones].slice(0, 30);
      setConversaciones(listaNueva);
      setIdActiva(idActual);
      persistir(listaNueva);
    } else {
      actualizarConversacion(idActual, listaMensajesBase);
    }

    setInput('');
    setCargando(true);

    try {
      // Enviar historial reciente para contexto de conversacion
      const historialReciente = mensajes.slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch('/api/ia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensaje: texto, historial: historialReciente, breve, stream: true }),
      });

      const esStream = (res.headers.get('content-type') || '').includes('text/event-stream');

      if (esStream && res.ok && res.body) {
        const idMsg = nuevoId();
        let acumulado = '';
        let eventoFinal = null;

        const pintar = () => {
          actualizarConversacion(idActual, [
            ...listaMensajesBase,
            {
              id: idMsg,
              role: 'assistant',
              content: acumulado || '…',
              hora: formatHora(),
            },
          ]);
        };
        pintar();

        const reader = res.body.getReader();
        const decodificador = new TextDecoder();
        let buffer = '';
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decodificador.decode(value, { stream: true });
          const partes = buffer.split('\n\n');
          buffer = partes.pop() || '';
          for (const parte of partes) {
            const linea = parte.trim();
            if (!linea.startsWith('data:')) continue;
            let evento;
            try {
              evento = JSON.parse(linea.slice(5).trim());
            } catch {
              continue;
            }
            if (evento.delta) {
              acumulado += evento.delta;
              pintar();
            }
            if (evento.fin) eventoFinal = evento;
          }
        }

        const textoFinal = eventoFinal?.respuesta || acumulado;
        const primeraRespuesta = !listaMensajesBase.some((m) => m.role === 'assistant');
        const contenido =
          primeraRespuesta && eventoFinal?.avisoIA ? `${TEXTO_IA_LARGO}\n\n${textoFinal}` : textoFinal;
        const final = [
          ...listaMensajesBase,
          {
            id: idMsg,
            role: 'assistant',
            content: contenido,
            hora: formatHora(),
            ...(eventoFinal?.accionPropuesta
              ? { accionPropuesta: eventoFinal.accionPropuesta, accionEstado: { fase: 'pendiente' } }
              : {}),
          },
        ];
        actualizarConversacion(idActual, final);
        if (hablar && leerRef.current) hablar(textoFinal);
      } else {
        const data = await res.json();

        if (res.ok && data.respuesta) {
          const primeraRespuesta = !listaMensajesBase.some((m) => m.role === 'assistant');
          const contenido = primeraRespuesta && data.avisoIA
            ? `${TEXTO_IA_LARGO}\n\n${data.respuesta}`
            : data.respuesta;
          const final = [...listaMensajesBase, {
            id: nuevoId(),
            role: 'assistant',
            content: contenido,
            hora: formatHora(),
            ...(data.accionPropuesta
              ? { accionPropuesta: data.accionPropuesta, accionEstado: { fase: 'pendiente' } }
              : {}),
          }];
          actualizarConversacion(idActual, final);
          if (hablar && leerRef.current) hablar(data.respuesta);
        } else {
          const tipo = data?.tipo || 'ERROR_SERVICIO';
          const info = ERRORES_UI[tipo] || ERRORES_UI.ERROR_SERVICIO;
          const final = [...listaMensajesBase, { id: nuevoId(), role: 'assistant', content: `**${info.titulo}**\n\n${info.detalle}`, hora: formatHora(), esError: true }];
          actualizarConversacion(idActual, final);
        }
      }
    } catch {
      const final = [...listaMensajesBase, { id: nuevoId(), role: 'assistant', content: `**Sin conexión**\n\nNo se pudo conectar con el servidor. Verificá tu conexión e intentá de nuevo.`, hora: formatHora(), esError: true }];
      actualizarConversacion(idActual, final);
    } finally {
      setCargando(false);
      inputRef.current?.focus();
    }
  }

  // ─── Modo voz ───────────────────────────
  function hablar(texto) {
    if (!leerRef.current || !TTS_SUPPORTED) return;
    const limpio = textoParaVoz(texto);
    if (!limpio) return;
    const sintesis = window.speechSynthesis;
    sintesis.cancel();
    const voces = sintesis.getVoices();
    const voz = voces.find((v) => /^es[-_]/.test(v.lang)) || null;
    const trozoMax = 300;
    for (let i = 0; i < limpio.length; i += trozoMax) {
      const u = new SpeechSynthesisUtterance(limpio.slice(i, i + trozoMax));
      u.lang = 'es-AR';
      u.rate = 1.04;
      u.pitch = 1;
      if (voz) u.voice = voz;
      sintesis.speak(u);
    }
  }

  function iniciarReconocedor() {
    if (recRef.current) return recRef.current;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = 'es-AR';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    recRef.current = rec;
    return rec;
  }

  function reiniciarPausaAutoEnvio() {
    if (pausaTimerRef.current) clearTimeout(pausaTimerRef.current);
    pausaTimerRef.current = setTimeout(() => {
      pausaTimerRef.current = null;
      const pedido = acumuladoRef.current.trim();
      if (!pedido || cargando) return;
      detenerEscucha();
      acumuladoRef.current = '';
      setTranscripto('');
      enviar(pedido, { breve: true, hablar: true });
    }, PAUSA_AUTO_ENVIO_MS);
  }

  function iniciarEscucha() {
    if (cargando) return;
    setVozError(null);
    reintentosRef.current = 0;
    if (TTS_SUPPORTED) window.speechSynthesis.cancel();

    let rec;
    try {
      rec = iniciarReconocedor();
    } catch {
      setVozError('No se pudo iniciar el reconocimiento de voz en este navegador.');
      return;
    }

    acumuladoRef.current = '';
    setTranscripto('');

    rec.onresult = (evento) => {
      reintentosRef.current = 0;
      let interino = '';
      let definitivo = '';
      for (let i = evento.resultIndex; i < evento.results.length; i++) {
        const r = evento.results[i];
        if (r.isFinal) definitivo += r[0].transcript;
        else interino += r[0].transcript;
      }
      acumuladoRef.current += definitivo;
      setTranscripto(acumuladoRef.current + interino);
      reiniciarPausaAutoEnvio();
    };

    rec.onerror = (e) => {
      const err = e.error;
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        setEscuchando(false);
        setVozError('Permiso de micrófono denegado. Permití el acceso al micrófono para usar el modo voz.');
      } else if (err === 'no-speech' || err === 'aborted') {
        // silencio o corte intencional: no es un error
      } else if (err === 'network') {
        setEscuchando(false);
        if (reintentosRef.current < 3) {
          reintentosRef.current += 1;
          setVozError('El servicio de voz tuvo un problema (error de red del navegador). Reintentando…');
          setTimeout(() => {
            try {
              recRef.current?.start();
              setEscuchando(true);
              setVozError(null);
            } catch {
              // si falla el reintento, el usuario toca el micrófono de nuevo
            }
          }, 900);
        } else {
          reintentosRef.current = 0;
          setVozError('El servicio de voz no respondió. Tocá el micrófono para volver a intentar.');
        }
      } else {
        setEscuchando(false);
        setVozError(`Error del reconocimiento de voz (${err}).`);
      }
    };

    rec.onend = () => {
      setEscuchando(false);
      if (pausaTimerRef.current) clearTimeout(pausaTimerRef.current);
      pausaTimerRef.current = null;
    };

    try {
      rec.start();
      setEscuchando(true);
    } catch {
      setEscuchando(false);
      setVozError('El reconocimiento de voz no se pudo iniciar.');
    }
  }

  function detenerEscucha() {
    if (pausaTimerRef.current) clearTimeout(pausaTimerRef.current);
    pausaTimerRef.current = null;
    try {
      recRef.current?.stop();
    } catch {
      // se ignora
    }
    setEscuchando(false);
  }

  function abrirModoVoz() {
    setVozError(null);
    setTranscripto('');
    setLeerRespuestas(true);
    leerRef.current = true;
    setModoVozAbierto(true);
    if (TTS_SUPPORTED) window.speechSynthesis.cancel();
  }

  function cerrarModoVoz() {
    detenerEscucha();
    setTranscripto('');
    setModoVozAbierto(false);
    // No se cancela el audio ni se apaga la lectura: la respuesta pendiente
    // sigue hablándose aunque el modal se haya cerrado.
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      enviar();
    }
  }

  async function copiar(mensaje) {
    try {
      await navigator.clipboard.writeText(mensaje);
      setCopiadoId(mensaje);
      setTimeout(() => setCopiadoId(null), 1500);
    } catch {
      // si falla el portapapeles, se ignora silenciosamente
    }
  }

  const vacio = useMemo(() => mensajes.length === 0 && !cargando, [mensajes, cargando]);

  const conversacionesFiltradas = useMemo(() => {
    const ordenadas = [...conversaciones].sort((a, b) => (b.creado || 0) - (a.creado || 0));
    return {
      hoy: ordenadas.filter((c) => {
        const d = new Date(c.creado).toDateString();
        return d === new Date().toDateString();
      }),
      previas: ordenadas.filter((c) => new Date(c.creado).toDateString() !== new Date().toDateString()),
    };
  }, [conversaciones]);

  return (
    <div className={styles.page}>
      {/* ─── Historial ─────────── */}
      <aside className={`${styles.sideCol} ${historialAbierto ? styles.sideColOpen : ''}`}>
        <div className={styles.sideColHeader}>
          <button className={styles.btnNewQuery} onClick={nuevaConsulta}>
            <span className={styles.btnNewText}>
              <span className={styles.btnNewIcon}>+</span>
              <span>Nueva consulta</span>
            </span>
            <span className={styles.shortcut}>{esMac ? '⌘ N' : 'Ctrl + N'}</span>
          </button>
          <button className={styles.sideCloseBtn} onClick={() => setHistorialAbierto(false)} aria-label="Cerrar historial"><Icono nombre="x" size={16} /></button>
        </div>

        <div className={`${styles.card} ${styles.historyCard}`}>
          <span className={styles.cardLabel}>Historial</span>
          <div className={styles.historyList}>
            {conversacionesFiltradas.hoy.length > 0 && (
              <div className={styles.historySection}>
                <div className={styles.historySectionHeader}>
                  <span className={styles.historySectionLabel}>Hoy</span>
                  <span className={styles.historySectionCount}>{conversacionesFiltradas.hoy.length}</span>
                </div>
                {conversacionesFiltradas.hoy.map((c) => (
                  <HistoryItem key={c.id} conv={c} activa={c.id === idActiva} onSelect={seleccionar} onDelete={eliminarConversacion} />
                ))}
              </div>
            )}
            {conversacionesFiltradas.previas.length > 0 && (
              <div className={styles.historySection}>
                <div className={styles.historySectionHeader}>
                  <span className={styles.historySectionLabel}>Anteriores</span>
                </div>
                {conversacionesFiltradas.previas.slice(0, 8).map((c) => (
                  <HistoryItem key={c.id} conv={c} activa={c.id === idActiva} onSelect={seleccionar} onDelete={eliminarConversacion} />
                ))}
              </div>
            )}
            {conversaciones.length === 0 && <p className={styles.historyEmpty}>No hay conversaciones todavía.</p>}
          </div>
        </div>
      </aside>

      {historialAbierto && <div className={styles.backdrop} onClick={() => setHistorialAbierto(false)} />}

      {/* ─── Workspace del chat ─────────── */}
      <section className={styles.workspace}>
        <div className={styles.workspaceHeader}>
          <div className={styles.workspaceHeaderLeft}>
            <button className={styles.menuBtn} onClick={() => setHistorialAbierto(true)} aria-label="Ver historial">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className={styles.menuIcon}>
                <path d="M3 6h18M9 12h12M3 18h18" />
              </svg>
            </button>
            <div className={styles.workspaceAvatar}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.jpg" alt="" className={styles.workspaceAvatarImg} />
            </div>
            <div className={styles.workspaceHeaderInfo}>
              <div className={styles.workspaceHeaderTitles}>
                <h2 className={styles.workspaceTitle}>Asistente IA de B&T</h2>
              </div>
              <p className={styles.workspaceSub}>En línea · datos en tiempo real</p>
            </div>
          </div>
          <div className={styles.workspaceActions}>
            <button className={styles.voiceBtn} onClick={abrirModoVoz} title="Modo voz" aria-label="Modo voz">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={styles.voiceBtnSvg}>
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="22" />
              </svg>
            </button>
            {mensajes.length > 0 && (
              <button className={styles.iconBtn} onClick={nuevaConsulta} title="Limpiar conversación" aria-label="Limpiar conversación">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={styles.iconBtnSvg}>
                  <path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6" />
                  <line x1="10" y1="11" x2="10" y2="17" />
                  <line x1="14" y1="11" x2="14" y2="17" />
                </svg>
              </button>
            )}
          </div>
        </div>

        <div className={styles.avisoWrap}>
          <AvisoIA />
        </div>

        <div className={styles.chat} ref={chatRef}>
          {vacio && (
            <div className={styles.welcome}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.jpg" alt="" className={styles.welcomeLogo} />
              <h2 className={styles.welcomeTitle}>¿Qué querés saber de tu negocio?</h2>
              <p className={styles.welcomeText}>
                Preguntá por ventas, clientes, turnos o stock. Te respondo con los datos reales de tu negocio.
              </p>

              {sugerencias.length > 0 && (
                <div className={styles.sugerenciasContainer}>
                  <div className={styles.sugerenciasLabel}>Algunas ideas</div>
                  {sugerencias.map((s) => (
                    <button
                      key={s.id}
                      className={styles.sugerenciaCard}
                      onClick={() => enviar(s.accion)}
                      title={s.descripcion}
                    >
                      <div className={styles.sugerenciaIcono}><Icono nombre="sparkles" size={15} /></div>
                      <div className={styles.sugerenciaInfo}>
                        <div className={styles.sugerenciaTitulo}>{s.titulo}</div>
                        <div className={styles.sugerenciaDesc}>{s.descripcion}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {mensajes.map((m, i) => {
            const mostrarAvatarAsistente = i === 0 || mensajes[i - 1]?.role !== 'assistant';
            const mensajeWhatsApp = m.role === 'assistant' ? extraerMensajeWhatsApp(m.content) : null;
            const contenidoParaMostrar = m.role === 'assistant' ? limpiarTextoParaMostrar(m.content) : m.content;
            return (
              <div key={m.id ?? i} className={`${styles.mensaje} ${m.role === 'user' ? styles.userMsg : styles.assistantMsg} ${m.esError ? styles.errorMsg : ''}`}>
                {m.role === 'assistant' && (
                  <span className={`${styles.avatar} ${mostrarAvatarAsistente ? '' : styles.avatarOculto}`}>
                    {mostrarAvatarAsistente && <Icono nombre={m.esError ? 'alert' : 'sparkles'} size={14} />}
                  </span>
                )}
                <div className={styles.mensajeCol}>
                  <div className={styles.burbuja}>
                    {m.role === 'assistant' ? <Markdown content={contenidoParaMostrar} /> : m.content}
                  </div>
                  {m.accionPropuesta && (
                    <TarjetaAccion
                      propuesta={m.accionPropuesta}
                      estado={m.accionEstado}
                      onAprobar={() => aplicarAccion(idActiva, m)}
                      onRechazar={() => descartarAccion(idActiva, m)}
                    />
                  )}
                  {m.role === 'assistant' && !m.esError && (
                    <div className={styles.iaBadgeRow}><AIResultBadge /></div>
                  )}
                  {mensajeWhatsApp && (
                    <div className={styles.whatsappPreview}>
                      <div className={styles.whatsappLabel}>Mensaje para WhatsApp:</div>
                      <div className={styles.whatsappTexto}>{mensajeWhatsApp}</div>
                      <button
                        className={styles.whatsappCopyBtn}
                        onClick={() => copiar(mensajeWhatsApp)}
                        title="Copiar mensaje para WhatsApp"
                      >
                        {copiadoId === mensajeWhatsApp ? 'Copiado!' : 'Copiar para WhatsApp'}
                      </button>
                    </div>
                  )}
                  <div className={styles.metaRow}>
                    <span className={styles.hora}>{m.hora}</span>
                    {m.role === 'assistant' && !m.esError && (
                      <button
                        className={styles.copyBtn}
                        onClick={() => copiar(m.content)}
                        title="Copiar respuesta"
                        aria-label="Copiar respuesta"
                      >
                        {copiadoId === m.content ? 'Copiado' : 'Copiar'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {cargando && (
            <div className={`${styles.mensaje} ${styles.assistantMsg}`}>
              <span className={styles.avatar}><Icono nombre="sparkles" size={14} /></span>
              <div className={styles.mensajeCol}>
                <div className={`${styles.burbuja} ${styles.typingContent}`}>
                  <div className={styles.typing}>
                    <span className={styles.dot} />
                    <span className={styles.dot} />
                    <span className={styles.dot} />
                  </div>
                  <span className={styles.typingLabel}>Consultando tus datos…</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className={styles.composer}>
          <div className={styles.inputBox}>
            <textarea
              ref={inputRef}
              className={styles.input}
              placeholder="Preguntale algo sobre tu negocio..."
              value={input}
              onChange={handleInput}
              onKeyDown={handleKeyDown}
              rows={1}
              disabled={cargando}
            />
            <div className={styles.inputFooter}>
              <span className={styles.inputHint}>Presioná Enter para enviar</span>
              <button className={styles.sendBtn} onClick={() => enviar()} disabled={!input.trim() || cargando}>
                <span>Consultar</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={styles.sendIcon}>
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </section>

      {modoVozAbierto && (
        <Modal title="Modo voz" onClose={cerrarModoVoz}>
          <div className={styles.vozModal}>
            {soporteVoz === false && (
              <div className={styles.vozUnsupported}>
                <strong>Este navegador no soporta reconocimiento de voz.</strong>
                <p>Para hablar con el asistente usá Chrome o Edge. Mientras tanto podés seguir escribiendo normalmente.</p>
              </div>
            )}
            {soporteVoz && (
              <>
                <div className={styles.vozStatusRow}>
                  <span className={`${styles.vozStatusDot} ${escuchando ? styles.vozStatusDotOn : ''}`} />
                  <span className={styles.vozStatusText}>{escuchando ? 'Escuchando…' : 'Listo para escuchar'}</span>
                </div>

                <button
                  type="button"
                  className={`${styles.vozBigBtn} ${escuchando ? styles.vozBigBtnOn : ''}`}
                  onClick={escuchando ? detenerEscucha : iniciarEscucha}
                  disabled={cargando}
                  aria-label={escuchando ? 'Dejar de escuchar' : 'Empezar a escuchar'}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <line x1="12" y1="19" x2="12" y2="22" />
                  </svg>
                </button>

                <p className={styles.vozHint}>{escuchando ? 'Hablá ahora · se envía solo al hacer una pausa' : 'Tocá el micrófono y hablá'}</p>

                <div className={styles.vozTranscripto}>{transcripto || '…'}</div>

                {vozError && <p className={styles.vozError}>{vozError}</p>}

                <div className={styles.vozRow}>
                  <button
                    type="button"
                    className={styles.vozSendBtn}
                    disabled={!transcripto.trim() || cargando}
                    onClick={() => {
                      const pedido = transcripto.trim();
                      if (!pedido) return;
                      detenerEscucha();
                      acumuladoRef.current = '';
                      setTranscripto('');
                      enviar(pedido);
                    }}
                  >
                    {cargando ? 'Procesando…' : 'Enviar texto'}
                  </button>
                  <label className={styles.vozToggle}>
                    <input
                      type="checkbox"
                      checked={leerRespuestas}
                      onChange={(e) => {
                        setLeerRespuestas(e.target.checked);
                        leerRef.current = e.target.checked;
                        if (!e.target.checked && TTS_SUPPORTED) window.speechSynthesis.cancel();
                      }}
                    />
                    <span>Leer respuesta en voz alta</span>
                  </label>
                </div>

                <div className={styles.vozTextoRow}>
                  <input
                    type="text"
                    className={styles.vozTextoInput}
                    placeholder="O escribí tu pregunta acá…"
                    value={textoModal}
                    onChange={(e) => setTextoModal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && textoModal.trim() && !cargando) {
                        enviar(textoModal.trim(), { breve: true, hablar: true });
                        setTextoModal('');
                      }
                    }}
                    disabled={cargando}
                  />
                  <button
                    type="button"
                    className={styles.vozTextoEnviar}
                    disabled={!textoModal.trim() || cargando}
                    onClick={() => {
                      enviar(textoModal.trim(), { breve: true, hablar: true });
                      setTextoModal('');
                    }}
                  >
                    Enviar
                  </button>
                </div>
                <p className={styles.vozTextoHint}>Escribí o hablá: la respuesta se lee en voz alta.</p>
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

function HistoryItem({ conv, activa, onSelect, onDelete }) {
  return (
    <div className={`${styles.historyItem} ${activa ? styles.historyItemActive : ''}`} onClick={() => onSelect(conv.id)} role="button" tabIndex={0}>
      <span className={styles.historyItemIcon}><Icono nombre="message" size={14} /></span>
      <div className={styles.historyItemInfo}>
        <span className={styles.historyItemTitle}>{conv.titulo}</span>
        <span className={styles.historyItemMeta}>
          {formatFechaRelativa(conv.creado || ahoraMs())} · {conv.mensajes?.length || 0} mensajes
        </span>
      </div>
      <button
        className={styles.historyDelete}
        onClick={(e) => { e.stopPropagation(); onDelete(conv.id); }}
        title="Eliminar conversación"
        aria-label="Eliminar conversación"
      ><Icono nombre="x" size={12} /></button>
    </div>
  );
}
