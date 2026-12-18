'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Icono from '@/components/ui/Icono';
import { armarMenu } from '@/lib/menu';
import { EVENTO_DIVIDIR, anchoPanel, rutaDividible } from '@/lib/dividir';
import styles from './PantallaDividida.module.css';

const CLAVE = 'bt-dividida';
// Lo que cambia en un lado y el otro tiene que volver a leer.
const COMPARTIDOS = ['bt:cobro-hecho', 'bt:turno-hecho', 'bt:caja'];

const leer = () => {
  try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { return {}; }
};
const guardar = (dato) => {
  try { localStorage.setItem(CLAVE, JSON.stringify({ ...leer(), ...dato })); } catch {}
};

// Todas las pantallas que esta persona puede ver, para elegir cuál va al costado.
function pantallasDe(menu) {
  const lista = menu.secciones.flatMap((s) => (s.vistas || s.pestanias).map((p) => ({ href: p.href, label: p.label, grupo: s.label })));
  return lista.filter((p, i) => rutaDividible(p.href) && lista.findIndex((x) => x.href === p.href) === i);
}

export default function PantallaDividida({ negocio, miembro, embebido }) {
  const pathname = usePathname();
  const router = useRouter();
  const menu = useMemo(() => armarMenu(negocio, miembro), [negocio, miembro]);
  const pantallas = useMemo(() => pantallasDe(menu), [menu]);

  const [dentro, setDentro] = useState(embebido); // ¿soy yo el panel de la derecha?
  const [src, setSrc] = useState(null); // lo que carga el marco
  const [ruta, setRuta] = useState(null); // dónde está parado ahora
  const [ancho, setAncho] = useState(0);
  const [hayCambios, setHayCambios] = useState(false);
  const [menuClic, setMenuClic] = useState(null);
  const [zonaSoltar, setZonaSoltar] = useState(false);
  const [estirando, setEstirando] = useState(false);
  const marco = useRef(null);
  const abierta = !!src && ancho > 0;

  const libre = useCallback(() => {
    const barra = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sidebar-w')) || 0;
    return window.innerWidth - (window.innerWidth <= 768 ? 0 : barra);
  }, []);
  const entra = useCallback(() => anchoPanel(0.44, libre()) > 0, [libre]);

  const abrir = useCallback((href) => {
    if (!rutaDividible(href)) return;
    if (!entra()) { router.push(href); return; } // sin lugar para dos, se abre normal
    guardar({ href, abierta: true });
    setAncho(anchoPanel(leer().fraccion, libre()));
    setHayCambios(false);
    setRuta(href);
    setSrc((antes) => {
      if (antes && marco.current) marco.current.contentWindow.location.assign(href);
      return antes || href;
    });
  }, [entra, libre, router]);

  const cerrar = useCallback(() => {
    guardar({ abierta: false });
    setSrc(null);
    setRuta(null);
  }, []);

  const alternar = useCallback(() => {
    if (src) { cerrar(); return; }
    const ultima = leer().href;
    // La primera vez: la agenda o la caja, lo que no estés viendo.
    const comun = ['/turnos', '/cobros', '/productos', '/clientes', '/dashboard'].find((h) => !pathname.startsWith(h) && pantallas.some((p) => p.href === h));
    abrir(ultima && ultima !== pathname ? ultima : comun || pantallas.find((p) => !p.href.startsWith(pathname))?.href);
  }, [src, cerrar, abrir, pathname, pantallas]);

  // Dentro del marco: sin menú ni Milo, y avisa en qué pantalla está.
  useEffect(() => { if (window.self !== window.top) setDentro(true); }, []);
  useEffect(() => {
    if (!dentro) return;
    document.documentElement.dataset.panel = '1';
    window.dispatchEvent(new CustomEvent('bt:ruta', { detail: pathname }));
  }, [dentro, pathname]);

  // Volver a dejarla como estaba.
  useEffect(() => {
    if (window.self !== window.top) return;
    const g = leer();
    if (g.abierta && rutaDividible(g.href) && anchoPanel(g.fraccion, libre())) abrir(g.href);
    // Solo al entrar al panel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (dentro) return undefined;
    const alPedir = (e) => {
      const d = e.detail || {};
      if (d.alternar) alternar();
      else if (d.href) abrir(d.href);
    };
    window.addEventListener(EVENTO_DIVIDIR, alPedir);
    return () => window.removeEventListener(EVENTO_DIVIDIR, alPedir);
  }, [dentro, abrir, alternar]);

  // El menú de al lado cambia de ancho y la ventana también.
  useEffect(() => {
    if (!src) return undefined;
    const medir = () => setAncho(anchoPanel(leer().fraccion, libre()));
    const vigia = new MutationObserver(medir);
    vigia.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    window.addEventListener('resize', medir);
    return () => { vigia.disconnect(); window.removeEventListener('resize', medir); };
  }, [src, libre]);

  useEffect(() => {
    const r = document.documentElement;
    if (abierta) { r.style.setProperty('--lado-w', `${ancho}px`); r.dataset.dividida = '1'; }
    else { r.style.removeProperty('--lado-w'); delete r.dataset.dividida; }
    window.dispatchEvent(new CustomEvent('bt:lado'));
  }, [abierta, ancho]);

  // Puente entre los dos lados: cambios de plata y turnos, tema, ruta y pedidos.
  const conectar = useCallback(() => {
    const otra = marco.current?.contentWindow;
    if (!otra) return;
    const reenviar = (destino) => (e) => {
      if (e.detail?.deOtroLado) return;
      destino.dispatchEvent(new destino.CustomEvent(e.type, { detail: { ...e.detail, deOtroLado: true } }));
      setHayCambios(false);
    };
    const haciaAlla = reenviar(otra);
    const haciaAca = reenviar(window);
    COMPARTIDOS.forEach((n) => { window.addEventListener(n, haciaAlla); otra.addEventListener(n, haciaAca); });
    otra.addEventListener('bt:ruta', (e) => { setRuta(e.detail); guardar({ href: e.detail }); });
    otra.addEventListener(EVENTO_DIVIDIR, (e) => {
      if (e.detail?.alternar) cerrar();
      else if (e.detail?.href) abrir(e.detail.href);
    });
    const tema = () => {
      const t = document.documentElement.getAttribute('data-theme');
      if (t) otra.document.documentElement.setAttribute('data-theme', t);
    };
    tema();
    const vigia = new MutationObserver(tema);
    vigia.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    otra.addEventListener('pagehide', () => {
      vigia.disconnect();
      COMPARTIDOS.forEach((n) => window.removeEventListener(n, haciaAlla));
    });
  }, [abrir, cerrar]);

  // Otras formas de dividir: Alt+clic, clic derecho y arrastrar un enlace del menú.
  useEffect(() => {
    if (dentro) return undefined;
    const enlace = (e) => {
      const a = e.target.closest?.('a[href]');
      const href = a?.getAttribute('href');
      return href && rutaDividible(href) ? href : null;
    };
    const clic = (e) => {
      setMenuClic(null);
      const href = e.altKey && enlace(e);
      if (!href || !entra()) return;
      e.preventDefault();
      e.stopPropagation();
      abrir(href);
    };
    const derecho = (e) => {
      const href = enlace(e);
      if (!href || e.shiftKey || !entra()) return; // con Shift queda el menú del navegador
      e.preventDefault();
      setMenuClic({ href, x: Math.min(e.clientX, window.innerWidth - 250), y: Math.min(e.clientY, window.innerHeight - 150) });
    };
    let arrastrado = null;
    const empieza = (e) => { arrastrado = entra() ? enlace(e) : null; if (arrastrado) setZonaSoltar(true); };
    const termina = () => { arrastrado = null; setZonaSoltar(false); };
    const encima = (e) => { if (arrastrado && e.clientX > window.innerWidth * 0.6) e.preventDefault(); };
    const soltar = (e) => {
      if (!arrastrado || e.clientX <= window.innerWidth * 0.6) return;
      e.preventDefault();
      abrir(arrastrado);
      termina();
    };
    const tecla = (e) => { if (e.key === 'Escape') setMenuClic(null); };
    document.addEventListener('click', clic, true);
    document.addEventListener('contextmenu', derecho);
    document.addEventListener('dragstart', empieza);
    document.addEventListener('dragend', termina);
    document.addEventListener('dragover', encima);
    document.addEventListener('drop', soltar);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('click', clic, true);
      document.removeEventListener('contextmenu', derecho);
      document.removeEventListener('dragstart', empieza);
      document.removeEventListener('dragend', termina);
      document.removeEventListener('dragover', encima);
      document.removeEventListener('drop', soltar);
      document.removeEventListener('keydown', tecla);
    };
  }, [dentro, abrir, entra]);

  if (dentro) return null;

  const fijar = (px) => {
    const total = libre();
    const nuevo = anchoPanel(px / total, total);
    if (!nuevo) return;
    setAncho(nuevo);
    guardar({ fraccion: nuevo / total });
  };

  // La de la derecha pasa a ser la principal y al revés.
  const intercambiar = () => {
    const izquierda = pathname + window.location.search;
    const derecha = ruta || src;
    abrir(izquierda);
    router.push(derecha);
  };

  const elegida = pantallas.find((p) => p.href === ruta) || pantallas.find((p) => ruta?.startsWith(p.href.split('?')[0]));

  return (
    <>
      {abierta && (
        <aside className={styles.lado} aria-label="Segunda pantalla" style={{ width: ancho }}>
          <div
            className={styles.divisor}
            role="separator"
            aria-orientation="vertical"
            aria-label="Ancho de la segunda pantalla"
            aria-valuenow={ancho}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') { e.preventDefault(); fijar(ancho + 40); }
              if (e.key === 'ArrowRight') { e.preventDefault(); fijar(ancho - 40); }
            }}
            onDoubleClick={() => fijar(libre() / 2)}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setEstirando(true); }}
            onPointerMove={(e) => { if (estirando) fijar(window.innerWidth - e.clientX); }}
            onPointerUp={() => setEstirando(false)}
            onPointerCancel={() => setEstirando(false)}
          />
          <header className={styles.cabecera}>
            <select className={styles.elegir} value={elegida?.href || ''} onChange={(e) => abrir(e.target.value)} aria-label="Qué pantalla ver al costado">
              {!elegida && <option value="">Otra pantalla</option>}
              {pantallas.map((p) => <option key={p.href} value={p.href}>{p.label === p.grupo ? p.label : `${p.grupo}: ${p.label}`}</option>)}
            </select>
            <button type="button" className={styles.boton} onClick={() => { setHayCambios(false); marco.current?.contentWindow.location.reload(); }} aria-label="Actualizar" title="Actualizar"><Icono nombre="refresh" size={17} />{hayCambios && <i />}</button>
            <button type="button" className={styles.boton} onClick={intercambiar} aria-label="Cambiar de lado" title="Cambiar de lado"><Icono nombre="arrowLeft" size={17} /></button>
            <button type="button" className={styles.boton} onClick={() => { const a = ruta || src; cerrar(); router.push(a); }} aria-label="Ver sola" title="Ver sola"><Icono nombre="expand" size={17} /></button>
            <button type="button" className={styles.boton} onClick={cerrar} aria-label="Cerrar la segunda pantalla" title="Cerrar (D)"><Icono nombre="x" size={18} /></button>
          </header>
          <iframe ref={marco} src={src} name="bt-panel" title="Segunda pantalla" className={styles.marco} onLoad={conectar} style={estirando ? { pointerEvents: 'none' } : undefined} />
        </aside>
      )}

      {zonaSoltar && <div className={styles.soltar} aria-hidden="true"><span>Soltá acá para verla al costado</span></div>}

      {menuClic && (
        <div className={styles.menu} role="menu" style={{ left: menuClic.x, top: menuClic.y }}>
          <button type="button" role="menuitem" autoFocus onClick={() => { abrir(menuClic.href); setMenuClic(null); }}>Abrir al costado <kbd>Alt + clic</kbd></button>
          <button type="button" role="menuitem" onClick={() => { router.push(menuClic.href); setMenuClic(null); }}>Abrir acá</button>
          <button type="button" role="menuitem" onClick={() => { window.open(menuClic.href, '_blank', 'noopener'); setMenuClic(null); }}>Abrir en otra pestaña</button>
        </div>
      )}
    </>
  );
}
