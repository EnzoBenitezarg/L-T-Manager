'use client';

import { escucharGuia, escucharMilo, publicarMilo } from '@/lib/accionesRapidas';
import { GUIAS } from '@/lib/guiasMilo';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Mascota from './Mascota';
import BurbujaChat from './BurbujaChat';
import { buscarSenuelo, destinosDelMenu, leerSenuelos } from './senuelos';
import { elegirDestino, esPregunta, normalizar } from '@/lib/agente/router';
import { aplicarAcciones } from '@/lib/agente/propuestas';
import { guiaPara } from '@/lib/agente/guias';
import { arranquesPara } from '@/lib/agente/arranques';
import { useCobroHecho } from '@/lib/cobroRapido';
import { guardarLugar, leerLugar } from './lugar';
import Icono from '@/components/ui/Icono';
import { FLOTANTE, HISTORIAL, charlaDesdeFlotante, guardar, horaActual, leer } from '@/lib/agente/memoria';
import styles from './agente.module.css';

const MARGEN = 24;
const MAX_HILO = 30;
// Milo está yendo a mostrar algo: el chat se achica y él sale de su rincón.
const EN_CAMINO = ['caminando', 'señalando', 'tocando'];

// Tiene que coincidir con el tamaño del bicho en agente.module.css.
function esMovil() {
  return typeof window !== 'undefined' && window.innerWidth <= 768;
}

// La mascotita mide 52; entero, 96 (3 pixeles de pantalla por pixel) o 64 en el celular.
function tamBicho(mini = false) {
  if (mini) return 52;
  return esMovil() ? 64 : 96;
}

const AgenteCtx = createContext(null);

export function useAgente() {
  const ctx = useContext(AgenteCtx);
  if (!ctx) throw new Error('useAgente necesita estar dentro de AgenteProvider');
  return ctx;
}

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Con la pantalla dividida, Milo se queda del lado izquierdo.
function anchoUtil() {
  const lado = getComputedStyle(document.documentElement).getPropertyValue('--lado-w');
  return window.innerWidth - (parseFloat(lado) || 0);
}

function casaActual(mini) {
  if (typeof window === 'undefined') return { x: 0, y: 0 };
  const TAM = tamBicho(mini);
  const abajo = esMovil() ? 72 : MARGEN;
  const lado = esMovil() ? 8 : MARGEN;
  return { x: anchoUtil() - TAM - lado, y: window.innerHeight - TAM - abajo };
}

// El bichito no entra en la franja del menú lateral.
function limiteIzquierda() {
  if (typeof window === 'undefined') return 8;
  if (window.innerWidth <= 768) return 8;
  const valor = getComputedStyle(document.documentElement).getPropertyValue('--sidebar-w');
  return (parseFloat(valor) || 0) + 8;
}

function dentroDePantalla({ x, y }, mini) {
  return {
    x: Math.min(Math.max(x, limiteIzquierda()), anchoUtil() - tamBicho(mini) - 8),
    y: Math.min(Math.max(y, 8), window.innerHeight - tamBicho(mini) - 8),
  };
}

// El lugar se guarda como distancia a la esquina de abajo a la derecha: así
// queda igual aunque cambie el tamaño de la ventana.
function desdeEsquina(esquina, mini) {
  const TAM = tamBicho(mini);
  return dentroDePantalla({ x: anchoUtil() - TAM - esquina.r, y: window.innerHeight - TAM - esquina.b }, mini);
}

function aEsquina(pos, mini) {
  const TAM = tamBicho(mini);
  return { r: anchoUtil() - TAM - pos.x, b: window.innerHeight - TAM - pos.y };
}

function areaSolape(a, b) {
  const ancho = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const alto = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return ancho * alto;
}

// Busca el mejor lugar alrededor del control: derecha, izquierda, abajo, arriba.
// Gana el que no lo tapa; si todos tapan, el que menos tapa.
function colocarCerca(r) {
  const TAM = tamBicho();
  const hueco = 20;
  const minX = limiteIzquierda();
  const maxX = anchoUtil() - TAM - 8;
  const maxY = window.innerHeight - TAM - (esMovil() ? 72 : 8);
  const centroX = r.left + r.width / 2 - TAM / 2;
  const centroY = r.top + r.height / 2 - TAM / 2;

  const candidatos = [
    { x: r.right + hueco, y: centroY },
    { x: r.left - TAM - hueco, y: centroY },
    { x: centroX, y: r.bottom + hueco },
    { x: centroX, y: r.top - TAM - hueco },
  ];

  const zona = { x: r.left - 12, y: r.top - 12, w: r.width + 24, h: r.height + 24 };

  let mejor = null;
  for (const c of candidatos) {
    const x = Math.min(Math.max(c.x, minX), maxX);
    const y = Math.min(Math.max(c.y, 8), maxY);
    const caja = { x, y, w: TAM, h: TAM };
    const costo = areaSolape(caja, zona) + Math.abs(x - c.x) + Math.abs(y - c.y);
    if (!mejor || costo < mejor.costo) mejor = { x, y, costo };
  }

  return { x: mejor.x, y: mejor.y };
}

function calcularBurbuja(pos, marca) {
  if (typeof window === 'undefined') return undefined;

  if (window.innerWidth <= 768) {
    return undefined;
  }

  const TAM = tamBicho();
  const ancho = 340;
  const alto = 190;

  // Se abre del lado del bicho que tiene más lugar y no tapa el control marcado.
  const derecha = { left: pos.x + TAM + 12, top: pos.y + TAM / 2 - alto / 2 };
  const izquierda = { left: pos.x - ancho - 12, top: pos.y + TAM / 2 - alto / 2 };

  const cabe = (c) => c.left >= 12 && c.left + ancho <= anchoUtil() - 12;
  const zona = marca
    ? { x: marca.x - 8, y: marca.y - 8, w: marca.w + 16, h: marca.h + 16 }
    : null;

  const tapa = (c) => (zona ? areaSolape({ x: c.left, y: c.top, w: ancho, h: alto }, zona) > 0 : false);

  const preferida = pos.x + TAM / 2 < anchoUtil() / 2 ? derecha : izquierda;
  const alterna = preferida === derecha ? izquierda : derecha;

  let elegida = null;
  if (cabe(preferida) && !tapa(preferida)) elegida = preferida;
  else if (cabe(alterna) && !tapa(alterna)) elegida = alterna;
  else if (cabe(preferida)) elegida = preferida;
  else if (cabe(alterna)) elegida = alterna;

  if (!elegida) return undefined;

  return {
    left: Math.min(Math.max(elegida.left, 12), anchoUtil() - ancho - 12),
    top: Math.min(Math.max(elegida.top, 12), window.innerHeight - alto - 12),
    right: 'auto',
    bottom: 'auto',
    width: ancho,
  };
}

// El chat va pegado a Milo, del lado con más lugar, y lo acompaña cuando lo arrastran.
function calcularChat(pos) {
  if (typeof window === 'undefined' || esMovil()) return undefined;
  const ancho = 400;
  const alto = Math.min(640, window.innerHeight - 24);
  const izquierda = pos.x - ancho - 12;
  const derecha = pos.x + tamBicho() + 12;
  const entraIzq = izquierda >= 12;
  const entraDer = derecha + ancho <= anchoUtil() - 12;
  const alCentro = pos.x + tamBicho() / 2 > anchoUtil() / 2;
  const left = entraIzq && (alCentro || !entraDer) ? izquierda : entraDer ? derecha : Math.max(12, anchoUtil() - ancho - 12);
  const top = Math.min(Math.max(pos.y + tamBicho() - alto, 12), window.innerHeight - alto - 12);
  return { left, top, right: 'auto', bottom: 'auto', width: ancho, height: alto };
}

function destinosDe(senuelos) {
  return senuelos
    .filter((s) => s.id.startsWith('nav/'))
    .map((s) => ({ href: s.id.slice(4), texto: s.texto, id: s.id }));
}

export default function AgenteProvider({ children, rubro }) {
  const [estado, setEstado] = useState('reposo');
  const [pos, setPos] = useState({ x: 0, y: 0, ms: 0 });
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState([]);
  const [arrastrando, setArrastrando] = useState(false);
  const [marca, setMarca] = useState(null);
  const [pensando, setPensando] = useState(false);
  const [esperando, setEsperando] = useState(false);
  const [progreso, setProgreso] = useState({ actual: 0, total: 0 });
  const [ubicado, setUbicado] = useState(false);
  const [visto, setVisto] = useState(false);
  // Lo que Milo propone y espera aprobación: { acciones, estado }.
  const [propuesta, setPropuesta] = useState(null);
  const [deshacer, setDeshacer] = useState(null);
  const [estadoAgente, setEstadoAgente] = useState(null);

  const [mini, setMini] = useState(false);
  const [enMarco, setEnMarco] = useState(false);

  const router = useRouter();
  const pathname = usePathname();

  const posRef = useRef({ x: 0, y: 0, ms: 0 });
  const casaRef = useRef({ x: 0, y: 0 });
  // Dónde lo dejó la persona, si lo movió de su rincón (distancia a la esquina).
  const elegida = useRef(null);
  const miniRef = useRef(false);
  const reaccion = useRef(null);
  const enCurso = useRef(false);
  const moviendo = useRef(false);
  const montado = useRef(false);
  const actividad = useRef(0);
  const ignorarClick = useRef(false);
  const avanceRef = useRef(null);
  const abortar = useRef(false);
  const marcadoRef = useRef(null);
  const arrastre = useRef({ activo: false, movido: false, dx: 0, dy: 0, x0: 0, y0: 0 });

  const fijarPos = useCallback((p) => {
    posRef.current = p;
    setPos(p);
  }, []);

  const lugar = useCallback(
    () => (elegida.current ? desdeEsquina(elegida.current, miniRef.current) : casaActual(miniRef.current)),
    []
  );

  // Una reacción corta que vuelve sola al reposo, sin pisar la siguiente.
  const reaccionar = useCallback((cual, ms) => {
    clearTimeout(reaccion.current);
    actividad.current = Date.now();
    setEstado(cual);
    reaccion.current = setTimeout(() => setEstado((e) => (e === cual ? 'reposo' : e)), ms);
  }, []);

  useCobroHecho(() => reaccionar('feliz', 1800));

  useEffect(() => {
    // En la mitad derecha de la pantalla dividida no hace falta un segundo Milo.
    setEnMarco(window.self !== window.top);
    const guardado = leerLugar();
    miniRef.current = guardado.mini;
    elegida.current = guardado.esquina;
    setMini(guardado.mini);
    const casa = lugar();
    casaRef.current = casa;
    fijarPos({ ...casa, ms: 0 });
    setUbicado(true);
    montado.current = true;
    reaccionar('saludo', 1600);

    const onResize = () => {
      if (moviendo.current) return;
      const c = lugar();
      casaRef.current = c;
      fijarPos({ ...c, ms: 220 });
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('bt:lado', onResize);
    return () => { window.removeEventListener('resize', onResize); window.removeEventListener('bt:lado', onResize); };
  }, [fijarPos, lugar, reaccionar]);

  useEffect(() => {
    setMensajes(leer(FLOTANTE).slice(-MAX_HILO));
  }, []);

  useEffect(() => {
    guardar(FLOTANTE, mensajes);
  }, [mensajes]);

  // Cuota, pendientes y si el negocio está vacío (para el arranque).
  useEffect(() => {
    let vivo = true;
    fetch('/api/agente/estado')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (vivo && d) setEstadoAgente(d);
      })
      .catch(() => null);
    return () => {
      vivo = false;
    };
  }, []);

  // Al cambiar de pantalla vuelve a su rincón, sin arrastrar la animación anterior.
  useEffect(() => {
    if (!montado.current) return;
    const c = lugar();
    casaRef.current = c;
    setEstado('reposo');
    setMarca(null);
    setEsperando(false);
    const resolver = avanceRef.current;
    avanceRef.current = null;
    if (resolver) resolver();
    fijarPos({ ...c, ms: 0 });
  }, [pathname, fijarPos, lugar]);

  // Se duerme si nadie lo usa.
  useEffect(() => {
    const id = setInterval(() => {
      if (abierto || moviendo.current || arrastre.current.activo) return;
      if (Date.now() - actividad.current > 90000) {
        setEstado((prev) => (prev === 'dormido' ? prev : 'dormido'));
      }
    }, 5000);
    return () => clearInterval(id);
  }, [abierto]);

  // Al abrir el chat se alegra un instante y la burbuja se acomoda a su lado.
  useEffect(() => {
    if (!abierto) return undefined;
    setVisto(true);
    setEstado('feliz');
    const t = setTimeout(() => setEstado('reposo'), 700);
    return () => clearTimeout(t);
  }, [abierto]);

  const decir = useCallback((texto, de = 'agente', extra = null) => {
    setMensajes((m) => [...m.slice(1 - MAX_HILO), { de, texto, hora: horaActual(), ...extra }]);
  }, []);

  const moverA = useCallback(async (x, y, ms) => {
    fijarPos({ x, y, ms });
    await esperar(ms + 30);
  }, [fijarPos]);

  const volverACasa = useCallback(async (ms = 520) => {
    const c = casaRef.current;
    setEstado('caminando');
    await moverA(c.x, c.y, ms);
    setEstado('reposo');
  }, [moverA]);

  const acercarseA = useCallback(async (id) => {
    // La pantalla puede estar montándose todavía: se espera hasta 3 segundos.
    let el = buscarSenuelo(id);
    for (let intento = 0; intento < 12 && !el; intento += 1) {
      await esperar(250);
      el = buscarSenuelo(id);
    }
    if (!el) return null;

    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    await esperar(240);

    // Se para al costado del control, nunca encima.
    const r = el.getBoundingClientRect();
    const destino = colocarCerca(r);
    const actual = posRef.current;
    const distancia = Math.hypot(destino.x - actual.x, destino.y - actual.y);
    const ms = Math.min(1100, Math.max(320, Math.round(distancia * 1.1)));

    setEstado('caminando');
    await moverA(destino.x, destino.y, ms);
    return el;
  }, [moverA]);

  const marcar = useCallback((el) => {
    marcadoRef.current = el || null;
    if (!el) {
      setMarca(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setMarca({ x: r.left - 6, y: r.top - 6, w: r.width + 12, h: r.height + 12 });
  }, []);

  // Si el usuario scrollea mientras la guía está abierta, el recuadro sigue al control.
  const conMarca = marca !== null;
  useEffect(() => {
    if (!conMarca) return undefined;
    const sincronizar = () => {
      const el = marcadoRef.current;
      if (!el || !document.contains(el)) return;
      const r = el.getBoundingClientRect();
      setMarca({ x: r.left - 6, y: r.top - 6, w: r.width + 12, h: r.height + 12 });
    };
    window.addEventListener('scroll', sincronizar, true);
    window.addEventListener('resize', sincronizar);
    return () => {
      window.removeEventListener('scroll', sincronizar, true);
      window.removeEventListener('resize', sincronizar);
    };
  }, [conMarca]);

  const pedirAvance = useCallback((actual, total) => {
    setProgreso({ actual, total });
    setEsperando(true);
    return new Promise((resolver) => {
      avanceRef.current = resolver;
    });
  }, []);

  const siguiente = useCallback(() => {
    setEsperando(false);
    const resolver = avanceRef.current;
    avanceRef.current = null;
    if (resolver) resolver();
  }, []);

  const terminar = useCallback(() => {
    abortar.current = true;
    setEsperando(false);
    const resolver = avanceRef.current;
    avanceRef.current = null;
    if (resolver) resolver();
  }, []);

  const irA = useCallback(async (id) => {
    // Cambiar de pantalla es instantáneo: no hace falta ver a Milo caminar hasta el menú.
    if (destinosDelMenu().some((d) => d.id === id)) {
      router.push(id.slice(3));
      return true;
    }
    moviendo.current = true;
    try {
      const el = await acercarseA(id);
      if (!el) return false;
      setEstado('señalando');
      await esperar(420);
      setEstado('tocando');
      await esperar(230);
      el.click();
      await esperar(280);
      return true;
    } finally {
      moviendo.current = false;
    }
  }, [acercarseA, router]);

  const aprobar = useCallback(async () => {
    if (!propuesta) return;
    const { acciones } = propuesta;
    setPropuesta({ acciones, estado: { fase: 'ejecutando' } });
    const r = await aplicarAcciones(acciones);
    decir(r.mensaje);
    setPropuesta(null);
    if (r.creados.length) setDeshacer(r.creados);
    if (r.hechas) {
      setEstado('feliz');
      setTimeout(() => setEstado('reposo'), 1800);
      router.refresh();
    }
  }, [decir, propuesta, router]);

  const rechazar = useCallback(() => {
    setPropuesta(null);
    decir('Listo, no cambié nada.');
  }, [decir]);

  const deshacerUltimo = useCallback(async () => {
    if (!deshacer) return;
    try {
      const res = await fetch('/api/agente/lote', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creados: deshacer }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        decir('Listo, lo deshice.');
        router.refresh();
      } else {
        decir(data.error || 'No pude deshacer.');
      }
    } catch {
      decir('Se cortó la conexión mientras deshacía.');
    }
    setDeshacer(null);
  }, [decir, deshacer, router]);

  const ejecutar = useCallback(async (pasos) => {
    abortar.current = false;
    const totalMarca = pasos.filter((p) => p.tipo === 'resaltar').length;
    let marcaN = 0;

    for (const paso of pasos) {
      if (abortar.current) break;

      if (paso.tipo === 'decir') {
        decir(paso.texto);
        continue;
      }
      if (paso.tipo === 'esperar') {
        await esperar(Math.min(3000, Number(paso.ms) || 700));
        continue;
      }
      if (paso.tipo === 'resaltar') {
        moviendo.current = true;
        const el = await acercarseA(paso.senuelo);
        if (!el) {
          if (paso.decir) decir(paso.decir);
          moviendo.current = false;
          continue;
        }
        if (paso.decir) decir(paso.decir);
        marcar(el);
        setEstado('señalando');

        if (totalMarca > 0) {
          marcaN += 1;
          await pedirAvance(marcaN, totalMarca);
        } else {
          await esperar(2000);
        }

        setMarca(null);
        moviendo.current = false;
        continue;
      }
      if (paso.tipo === 'ir' || paso.tipo === 'tocar') {
        if (paso.decir) decir(paso.decir);
        await irA(paso.senuelo);
        await esperar(650);
        continue;
      }
    }

    setEsperando(false);
    setMarca(null);
    setEstado('reposo');
    if (totalMarca > 0) await volverACasa();
  }, [acercarseA, decir, irA, marcar, pedirAvance, volverACasa]);

  const responder = useCallback(async (texto) => {
    const limpio = texto.trim();
    if (!limpio || enCurso.current) return;

    actividad.current = Date.now();
    enCurso.current = true;
    setPropuesta(null);
    setDeshacer(null);
    decir(limpio, 'usuario');
    setEstado('pensando');
    setPensando(true);

    const senuelos = leerSenuelos();
    const local = elegirDestino(limpio, destinosDe(senuelos));

    // Navegación pura: se resuelve sin modelo, cero tokens.
    if (local) {
      setPensando(false);
      decir(`Vamos a ${local.texto}.`);
      enCurso.current = false;
      await irA(local.id);
      return;
    }

    // Datos de ejemplo: se cargan o se borran sin pasar por el modelo.
    const tDemo = normalizar(limpio);
    const borraDemo = tDemo.includes('ejemplo') && /borrar|eliminar|sacar/.test(tDemo);
    const pideDemo = tDemo.includes('datos de ejemplo') || (tDemo.includes('ejemplo') && tDemo.includes('cargar'));

    if (pideDemo || borraDemo) {
      setPensando(false);
      decir(borraDemo ? 'Borrando los datos de ejemplo…' : 'Cargando datos de ejemplo…');
      try {
        const res = await fetch('/api/agente/demo', { method: borraDemo ? 'DELETE' : 'POST' });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          decir(
            borraDemo
              ? `Listo: saqué ${data.borrados} registros de ejemplo.`
              : `Listo: ${data.creados} registros de ejemplo. Cuando quieras los borro.`
          );
          router.refresh();
          const est = await fetch('/api/agente/estado')
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null);
          if (est) setEstadoAgente(est);
        } else {
          decir(data.error || 'No pude con los datos de ejemplo.');
        }
      } catch {
        decir('No pude con los datos de ejemplo.');
      }
      setEstado('reposo');
      enCurso.current = false;
      return;
    }

    try {
      const res = await fetch('/api/agente', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mensaje: limpio,
          ruta: pathname,
          senuelos: senuelos.map(({ id, texto: t }) => ({ id, texto: t })),
          historial: mensajes.slice(-6).map(({ de, texto: t }) => ({ de, texto: t })),
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const guia = guiaPara(limpio);
        decir(data.error || 'No pude responderte.', 'agente', { error: true });
        if (guia) {
          await ejecutar(guia.pasos);
        } else {
          setEstado('alerta');
          await esperar(900);
          setEstado('reposo');
        }
        return;
      }

      const listos = Array.isArray(data.mensajes) && data.mensajes.length ? { listos: data.mensajes } : null;
      if (data.decir || listos) decir(data.decir || 'Te dejé los mensajes listos. Ábrelos y envíalos.', 'agente', listos);
      if (data.acciones?.length) setPropuesta({ acciones: data.acciones, estado: { fase: 'pendiente' } });

      if (Array.isArray(data.pasos) && data.pasos.length) {
        await ejecutar(data.pasos);

        // Si la guía navegó y no llegó a marcar nada, se pide la segunda parte
        // con los controles de la pantalla nueva.
        const navego = data.pasos.some((p) => p.tipo === 'ir');
        const marco = data.pasos.some((p) => p.tipo === 'resaltar');

        if (navego && !marco && esPregunta(limpio)) {
          await esperar(900);
          const nuevos = leerSenuelos();
          const res2 = await fetch('/api/agente', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              mensaje: `Ya estoy en la pantalla. Mostrame los controles para: ${limpio}`,
              ruta: window.location.pathname,
              senuelos: nuevos.map(({ id, texto: t }) => ({ id, texto: t })),
              historial: [],
            }),
          });
          const data2 = await res2.json().catch(() => ({}));
          if (Array.isArray(data2.pasos) && data2.pasos.length) {
            if (data2.decir) decir(data2.decir);
            await ejecutar(data2.pasos);
          }
        }
      } else {
        setEstado('reposo');
      }
    } catch {
      const guia = guiaPara(limpio);
      decir('Se cortó la conexión.', 'agente', { error: true });
      if (guia) {
        await ejecutar(guia.pasos);
      } else {
        setEstado('alerta');
        await esperar(900);
        setEstado('reposo');
      }
    } finally {
      setPensando(false);
      enCurso.current = false;
    }
  }, [decir, ejecutar, irA, mensajes, pathname, router]);

  const alternar = useCallback(() => {
    actividad.current = Date.now();
    setAbierto((v) => !v);
  }, []);

  const cerrar = useCallback(() => {
    setAbierto(false);
    terminar();
  }, [terminar]);

  const onPointerDown = useCallback((e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const actual = posRef.current;
    arrastre.current = {
      activo: true,
      movido: false,
      dx: e.clientX - actual.x,
      dy: e.clientY - actual.y,
      x0: e.clientX,
      y0: e.clientY,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }, []);

  const onPointerMove = useCallback((e) => {
    const a = arrastre.current;
    if (!a.activo) return;
    if (!a.movido && Math.hypot(e.clientX - a.x0, e.clientY - a.y0) < 6) return;
    a.movido = true;
    setArrastrando(true);
    clearTimeout(reaccion.current);
    setEstado('arrastrado');
    fijarPos({ ...dentroDePantalla({ x: e.clientX - a.dx, y: e.clientY - a.dy }, miniRef.current), ms: 0 });
  }, [fijarPos]);

  const onPointerUp = useCallback(() => {
    const a = arrastre.current;
    if (!a.activo) return;
    a.activo = false;
    setArrastrando(false);
    if (a.movido) {
      ignorarClick.current = true;
      casaRef.current = { x: posRef.current.x, y: posRef.current.y };
      elegida.current = aEsquina(casaRef.current, miniRef.current);
      guardarLugar({ mini: miniRef.current, esquina: elegida.current });
      reaccionar('aterriza', 420);
    }
  }, [reaccionar]);

  // Sin mouse también se puede mover: con las flechas.
  const onKeyDown = useCallback((e) => {
    const flecha = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
    if (!flecha) return;
    e.preventDefault();
    const p = dentroDePantalla({ x: posRef.current.x + flecha[0], y: posRef.current.y + flecha[1] }, miniRef.current);
    casaRef.current = p;
    elegida.current = aEsquina(p, miniRef.current);
    guardarLugar({ mini: miniRef.current, esquina: elegida.current });
    fijarPos({ ...p, ms: 120 });
    reaccionar('aterriza', 420);
  }, [fijarPos, reaccionar]);

  const alternarMini = useCallback(() => {
    miniRef.current = !miniRef.current;
    setMini(miniRef.current);
    guardarLugar({ mini: miniRef.current, esquina: elegida.current });
    const p = lugar();
    casaRef.current = p;
    fijarPos({ ...p, ms: 220 });
    reaccionar('aterriza', 420);
  }, [fijarPos, lugar, reaccionar]);

  const alEntrar = useCallback(() => {
    actividad.current = Date.now();
    setEstado((e) => (e === 'reposo' || e === 'dormido' ? 'saludo' : e));
  }, []);
  const alSalir = useCallback(() => setEstado((e) => (e === 'saludo' ? 'reposo' : e)), []);

  const onClick = useCallback(() => {
    if (ignorarClick.current) {
      ignorarClick.current = false;
      return;
    }
    alternar();
  }, [alternar]);

  // La charla flotante sigue en la pantalla de Milo, con lo que estaba por aprobarse.
  const agrandar = useCallback(() => {
    if (mensajes.length) {
      guardar(HISTORIAL, [charlaDesdeFlotante(mensajes, propuesta?.acciones), ...leer(HISTORIAL)].slice(0, 30));
      setMensajes([]);
      setPropuesta(null);
    }
    setAbierto(false);
    router.push('/ia');
  }, [mensajes, propuesta, router]);

  const empezarDeNuevo = useCallback(() => {
    setMensajes([]);
    setPropuesta(null);
    setDeshacer(null);
  }, []);

  const reintentar = useCallback(() => {
    const ultimo = mensajes.findLast((m) => m.de === 'usuario');
    if (!ultimo || enCurso.current) return;
    setMensajes((m) => m.slice(0, m.lastIndexOf(ultimo)));
    responder(ultimo.texto);
  }, [mensajes, responder]);

  const arranques = useMemo(() => arranquesPara(rubro), [rubro]);
  const guiando = esperando || marca !== null || EN_CAMINO.includes(estado);
  const chatCompleto = abierto && !guiando;
  const p = estadoAgente?.pendientes || {};
  const avisos = visto ? 0 : (p.deudas || 0) + (p.stock || 0);

  // "Te muestro cómo": va a la pantalla y señala el botón.
  useEffect(() => escucharGuia((id) => {
    const g = GUIAS[id];
    if (!g) return;
    setAbierto(true);
    if (g.ruta) router.push(g.ruta);
    ejecutar([{ tipo: 'resaltar', senuelo: g.senuelo, decir: g.texto }]);
  }), [ejecutar, router]);

  // El botón de Milo vive en la barra: acá se escucha y se le cuenta cómo está.
  useEffect(() => escucharMilo(() => (abierto ? cerrar() : alternar())), [abierto, alternar, cerrar]);
  useEffect(() => publicarMilo({ abierto, avisos }), [abierto, avisos]);

  const estiloBurbuja = guiando ? calcularBurbuja(pos, marca) : calcularChat(pos);

  return (
    <AgenteCtx.Provider value={{ estado, mensajes, abierto, alternar, responder, cerrar }}>
      {children}
      {/* Siempre a la vista (queda debajo de los paneles): se arrastra o se achica si tapa algo. */}
      {ubicado && !enMarco && !pathname.startsWith('/ia') && (
      <div className={styles.capa} data-agente-capa="1">
        {marca && (
          <div
            className={styles.marca}
            style={{
              transform: `translate3d(${marca.x}px, ${marca.y}px, 0)`,
              width: `${marca.w}px`,
              height: `${marca.h}px`,
            }}
          />
        )}
        {/* En el celular el chat ocupa la pantalla: Milo queda adentro, en la cabecera. */}
        {!(chatCompleto && esMovil()) && (
        <div
          className={`${styles.bichoWrap} ${arrastrando ? styles.arrastrando : ''} ${mini && !guiando ? styles.mini : ''}`}
          style={{
            transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
            transitionDuration: `${pos.ms}ms`,
          }}
        >
          <button
            type="button"
            className={styles.bichoBoton}
            onClick={onClick}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerEnter={alEntrar}
            onPointerLeave={alSalir}
            onKeyDown={onKeyDown}
            aria-label={`Hablar con Milo${avisos ? `. ${avisos} cosas para mirar` : ''}`}
            aria-expanded={abierto}
            title={abierto ? 'Cerrar el chat' : 'Hablar con Milo. Arrastralo para moverlo.'}
          >
            <Mascota estado={estado} rubro={rubro} mini={mini && !guiando} />
            {avisos > 0 && <span className={styles.avisos}>{avisos}</span>}
          </button>
          <button
            type="button"
            className={styles.achicar}
            onClick={alternarMini}
            aria-label={mini ? 'Agrandar a Milo' : 'Achicar a Milo'}
            title={mini ? 'Agrandar a Milo' : 'Achicar a Milo'}
          >
            <Icono nombre={mini ? 'expand' : 'minus'} size={14} />
          </button>
        </div>
        )}
        {abierto && (
          <BurbujaChat
            mensajes={mensajes}
            onEnviar={responder}
            onCerrar={cerrar}
            estilo={estiloBurbuja}
            pensando={pensando}
            esperando={esperando}
            progreso={progreso}
            onSiguiente={siguiente}
            onTerminar={terminar}
            propuesta={propuesta}
            onAprobar={aprobar}
            onRechazar={rechazar}
            deshacer={!!deshacer}
            onDeshacer={deshacerUltimo}
            guiando={guiando}
            onNueva={empezarDeNuevo}
            onAgrandar={agrandar}
            onReintentar={reintentar}
            arranques={arranques}
            ejemplos={!!estadoAgente?.esNuevo}
            cuota={estadoAgente?.cuota || null}
            pendientes={estadoAgente?.pendientes || null}
            onIr={irA}
          />
        )}
      </div>
      )}
    </AgenteCtx.Provider>
  );
}


