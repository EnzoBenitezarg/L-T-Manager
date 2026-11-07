'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Mascota from './Mascota';
import BurbujaChat from './BurbujaChat';
import { buscarSenuelo, leerSenuelos } from './senuelos';
import { elegirDestino, esPregunta, normalizar } from '@/lib/agente/router';
import { guiaPara } from '@/lib/agente/guias';
import styles from './agente.module.css';

const TAM = 120;
const MARGEN = 24;

const DESTINO = {
  cliente: 'nav/clientes',
  producto: 'nav/productos',
  servicio: 'nav/servicios',
  gasto: 'nav/gastos',
  turno: 'nav/turnos',
};

const AgenteCtx = createContext(null);

export function useAgente() {
  const ctx = useContext(AgenteCtx);
  if (!ctx) throw new Error('useAgente necesita estar dentro de AgenteProvider');
  return ctx;
}

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function casaActual() {
  if (typeof window === 'undefined') return { x: 0, y: 0 };
  const abajo = window.innerWidth <= 768 ? 96 : MARGEN;
  return { x: window.innerWidth - TAM - MARGEN, y: window.innerHeight - TAM - abajo };
}

// El bichito no entra en la franja del menú lateral.
function limiteIzquierda() {
  if (typeof window === 'undefined') return 8;
  if (window.innerWidth <= 768) return 8;
  const valor = getComputedStyle(document.documentElement).getPropertyValue('--sidebar-w');
  return (parseFloat(valor) || 0) + 8;
}

function areaSolape(a, b) {
  const ancho = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const alto = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return ancho * alto;
}

// Busca el mejor lugar alrededor del control: derecha, izquierda, abajo, arriba.
// Gana el que no lo tapa; si todos tapan, el que menos tapa.
function colocarCerca(r) {
  const hueco = 20;
  const minX = limiteIzquierda();
  const maxX = window.innerWidth - TAM - 8;
  const maxY = window.innerHeight - TAM - (window.innerWidth <= 768 ? 88 : 8);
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
    return { left: 12, right: 12, bottom: 104, top: 'auto', width: 'auto', maxHeight: '62vh' };
  }

  const ancho = 360;
  const alto = Math.min(470, window.innerHeight - 48);

  // Se abre del lado del bicho que tiene más lugar y no tapa el control marcado.
  const derecha = { left: pos.x + TAM + 12, top: pos.y + TAM / 2 - alto / 2 };
  const izquierda = { left: pos.x - ancho - 12, top: pos.y + TAM / 2 - alto / 2 };

  const cabe = (c) => c.left >= 12 && c.left + ancho <= window.innerWidth - 12;
  const zona = marca
    ? { x: marca.x - 8, y: marca.y - 8, w: marca.w + 16, h: marca.h + 16 }
    : null;

  const tapa = (c) => (zona ? areaSolape({ x: c.left, y: c.top, w: ancho, h: alto }, zona) > 0 : false);

  const preferida = pos.x + TAM / 2 < window.innerWidth / 2 ? derecha : izquierda;
  const alterna = preferida === derecha ? izquierda : derecha;

  let elegida = null;
  if (cabe(preferida) && !tapa(preferida)) elegida = preferida;
  else if (cabe(alterna) && !tapa(alterna)) elegida = alterna;
  else if (cabe(preferida)) elegida = preferida;
  else if (cabe(alterna)) elegida = alterna;

  if (!elegida) return undefined;

  return {
    left: Math.min(Math.max(elegida.left, 12), window.innerWidth - ancho - 12),
    top: Math.min(Math.max(elegida.top, 12), window.innerHeight - alto - 12),
    right: 'auto',
    bottom: 'auto',
    width: ancho,
    maxHeight: alto,
  };
}

function destinosDe(senuelos) {
  return senuelos
    .filter((s) => s.id.startsWith('nav/'))
    .map((s) => ({ href: s.id.slice(4), texto: s.texto, id: s.id }));
}

export default function AgenteProvider({ children }) {
  const [estado, setEstado] = useState('reposo');
  const [pos, setPos] = useState({ x: 0, y: 0, ms: 0 });
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState([]);
  const [arrastrando, setArrastrando] = useState(false);
  const [marca, setMarca] = useState(null);
  const [pensando, setPensando] = useState(false);
  const [esperando, setEsperando] = useState(false);
  const [progreso, setProgreso] = useState({ actual: 0, total: 0 });
  const [oculto, setOculto] = useState(false);
  const [confirmacion, setConfirmacion] = useState(null);
  const [deshacer, setDeshacer] = useState(null);
  const [estadoAgente, setEstadoAgente] = useState(null);

  const router = useRouter();
  const pathname = usePathname();

  const posRef = useRef({ x: 0, y: 0, ms: 0 });
  const casaRef = useRef({ x: 0, y: 0 });
  const enCurso = useRef(false);
  const moviendo = useRef(false);
  const montado = useRef(false);
  const actividad = useRef(0);
  const ignorarClick = useRef(false);
  const avanceRef = useRef(null);
  const confirmarRef = useRef(null);
  const abortar = useRef(false);
  const marcadoRef = useRef(null);
  const arrastre = useRef({ activo: false, movido: false, dx: 0, dy: 0, x0: 0, y0: 0 });

  const fijarPos = useCallback((p) => {
    posRef.current = p;
    setPos(p);
  }, []);

  useEffect(() => {
    const casa = casaActual();
    casaRef.current = casa;
    fijarPos({ ...casa, ms: 0 });
    montado.current = true;
    actividad.current = Date.now();

    const onResize = () => {
      if (moviendo.current) return;
      const c = casaActual();
      casaRef.current = c;
      fijarPos({ ...c, ms: 220 });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [fijarPos]);

  useEffect(() => {
    try {
      setOculto(localStorage.getItem('bt-bichito-oculto') === '1');
      const guardado = localStorage.getItem('bt-agente-hilo');
      if (guardado) {
        const hilo = JSON.parse(guardado);
        if (Array.isArray(hilo)) setMensajes(hilo.slice(-8));
      }
    } catch {
      // sin almacenamiento: arranca visible y sin hilo
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('bt-agente-hilo', JSON.stringify(mensajes.slice(-8)));
    } catch {
      // sin almacenamiento
    }
  }, [mensajes]);

  // Milo se presenta una vez por sesión, sin abrir la burbuja de golpe.
  useEffect(() => {
    try {
      if (sessionStorage.getItem('bt-milo-saludo')) return undefined;
      sessionStorage.setItem('bt-milo-saludo', '1');
    } catch {
      return undefined;
    }
    setMensajes((m) => (m.length ? m : [{ de: 'agente', texto: 'Hola, soy Milo. Te ayudo con el negocio.' }]));
    setEstado('feliz');
    const t = setTimeout(() => setEstado('reposo'), 2200);
    return () => clearTimeout(t);
  }, []);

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
    const c = casaActual();
    casaRef.current = c;
    setEstado('reposo');
    setMarca(null);
    setEsperando(false);
    const resolver = avanceRef.current;
    avanceRef.current = null;
    if (resolver) resolver();
    fijarPos({ ...c, ms: 380 });
  }, [pathname, fijarPos]);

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
    fijarPos({ ...casaRef.current, ms: 320 });
    setEstado('feliz');
    const t = setTimeout(() => setEstado('reposo'), 700);
    return () => clearTimeout(t);
  }, [abierto, fijarPos]);

  const decir = useCallback((texto, de = 'agente') => {
    setMensajes((m) => [...m.slice(-7), { de, texto }]);
  }, []);

  // Asoma la alerta si hay algo urgente cuando llega el estado.
  useEffect(() => {
    if (!estadoAgente) return undefined;
    const p = estadoAgente.pendientes || {};
    if ((p.stock || 0) > 0 || (p.deudas || 0) > 0) {
      setEstado('alerta');
      const t = setTimeout(() => setEstado('reposo'), 3500);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [estadoAgente]);

  const saludoHecho = useRef(false);
  useEffect(() => {
    if (!abierto || saludoHecho.current || !estadoAgente) return;
    saludoHecho.current = true;
    const p = estadoAgente.pendientes || {};
    const partes = [];
    if (p.turnos) partes.push(`${p.turnos} turnos`);
    if (p.deudas) partes.push(`${p.deudas} deudas`);
    if (p.stock) partes.push(`${p.stock} productos con stock bajo`);
    if (partes.length) decir(`Hoy tenés ${partes.join(', ')}. ¿Qué hacemos?`);
  }, [abierto, estadoAgente, decir]);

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
  }, [acercarseA]);

  const cargarLote = useCallback(async (entidad, items) => {
    decir(`Cargando ${items.length}…`);
    try {
      const res = await fetch('/api/agente/lote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entidad, items }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        decir(data.error || 'No pude cargar eso.');
        return null;
      }
      if (Array.isArray(data.ids) && data.ids.length) {
        setDeshacer({ entidad, ids: data.ids });
      }
      return data;
    } catch {
      decir('Se cortó la conexión mientras cargaba.');
      return null;
    }
  }, [decir]);

  const pedirConfirmacion = useCallback((entidad, items) => {
    setConfirmacion({ entidad, cantidad: items.length });
    return new Promise((resolver) => {
      confirmarRef.current = resolver;
    });
  }, []);

  const confirmar = useCallback(() => {
    setConfirmacion(null);
    const resolver = confirmarRef.current;
    confirmarRef.current = null;
    if (resolver) resolver(true);
  }, []);

  const cancelar = useCallback(() => {
    setConfirmacion(null);
    const resolver = confirmarRef.current;
    confirmarRef.current = null;
    if (resolver) resolver(false);
  }, []);

  const deshacerUltimo = useCallback(async () => {
    if (!deshacer) return;
    try {
      const res = await fetch('/api/agente/lote', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(deshacer),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        decir(`Deshice la carga: ${data.borrados} registros volvieron atrás.`);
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
      if (paso.tipo === 'crear') {
        const items = paso.items || [];
        const grande = items.length >= 5;
        if (grande) {
          const aceptado = await pedirConfirmacion(paso.entidad, items);
          if (!aceptado) {
            decir('Listo, no cargué nada.');
            break;
          }
        }
        const data = await cargarLote(paso.entidad, items);
        if (!data) break;
        router.refresh();
        decir(`Listo: ${data.creados} de ${items.length}.`);
        await esperar(500);
        const destino = DESTINO[paso.entidad];
        if (destino) {
          await irA(destino);
          await esperar(700);
        }
        decir('Acá tenés lo que me pediste.');
        await volverACasa();
        continue;
      }
    }

    setEsperando(false);
    setMarca(null);
    setEstado('reposo');
    if (totalMarca > 0) await volverACasa();
  }, [acercarseA, cargarLote, decir, irA, marcar, pedirAvance, pedirConfirmacion, router, volverACasa]);

  const responder = useCallback(async (texto) => {
    const limpio = texto.trim();
    if (!limpio || enCurso.current) return;

    actividad.current = Date.now();
    enCurso.current = true;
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
          historial: mensajes.slice(-4),
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const guia = guiaPara(limpio);
        decir(data.error || 'No pude consultar al asistente.');
        if (guia) {
          await ejecutar(guia.pasos);
        } else {
          setEstado('alerta');
          await esperar(900);
          setEstado('reposo');
        }
        return;
      }

      if (data.decir) decir(data.decir);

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
      decir('Me quedé sin conexión con el agente.');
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

  const alternarOculto = useCallback(() => {
    setAbierto(false);
    terminar();
    setOculto((v) => {
      const nuevo = !v;
      try {
        localStorage.setItem('bt-bichito-oculto', nuevo ? '1' : '0');
      } catch {
        // sin almacenamiento
      }
      return nuevo;
    });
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
    const x = Math.min(Math.max(e.clientX - a.dx, limiteIzquierda()), window.innerWidth - TAM - 8);
    const y = Math.min(Math.max(e.clientY - a.dy, 8), window.innerHeight - TAM - 8);
    fijarPos({ x, y, ms: 0 });
  }, [fijarPos]);

  const onPointerUp = useCallback(() => {
    const a = arrastre.current;
    if (!a.activo) return;
    a.activo = false;
    setArrastrando(false);
    if (a.movido) {
      ignorarClick.current = true;
      casaRef.current = { x: posRef.current.x, y: posRef.current.y };
      actividad.current = Date.now();
    }
  }, []);

  const onClick = useCallback(() => {
    if (ignorarClick.current) {
      ignorarClick.current = false;
      return;
    }
    alternar();
  }, [alternar]);

  const sugerencias = useMemo(() => {
    if (estadoAgente?.esNuevo) {
      return ['Cargar datos de ejemplo', 'Qué podés hacer', 'Andá a turnos'];
    }
    if (pathname.includes('/turnos')) return ['Cómo cargo un turno', 'Andá a cobros', 'Qué podés hacer'];
    if (pathname.includes('/clientes')) return ['Cómo cargo un cliente', 'Andá a cobros', 'Qué podés hacer'];
    if (pathname.includes('/cobros')) return ['Cómo cobro un turno', 'Andá a turnos', 'Qué podés hacer'];
    return ['Qué podés hacer', 'Andá a turnos', 'Cargá 5 clientes'];
  }, [estadoAgente, pathname]);

  const estiloBurbuja = calcularBurbuja(pos, marca);

  return (
    <AgenteCtx.Provider value={{ estado, mensajes, abierto, alternar, responder, cerrar }}>
      {children}
      {oculto && (
        <button
          type="button"
          className={styles.restaurar}
          onClick={alternarOculto}
          aria-label="Mostrar a B&T"
          title="Mostrar a B&T"
        >
          B&amp;T
        </button>
      )}
      {!oculto && (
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
        <div
          className={`${styles.bichoWrap} ${arrastrando ? styles.arrastrando : ''}`}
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
            aria-label={abierto ? 'Cerrar el chat de Milo' : 'Hablar con Milo'}
            aria-expanded={abierto}
            title="Tocame o arrastrame"
          >
            <Mascota estado={estado} />
          </button>
        </div>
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
            onOcultar={alternarOculto}
            confirmacion={confirmacion}
            onConfirmar={confirmar}
            onCancelar={cancelar}
            deshacer={!!deshacer}
            onDeshacer={deshacerUltimo}
            sugerencias={sugerencias}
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


