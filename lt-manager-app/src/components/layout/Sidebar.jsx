'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Icono from '@/components/ui/Icono';
import Marca from '@/components/ui/Marca';
import CaraMilo from '@/components/ui/CaraMilo';
import Popover from '@/components/ui/Popover';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { openCommandPalette } from '@/components/ui/CommandPalette';
import { abrirCobro } from '@/lib/cobroRapido';
import Campana from './Campana';
import styles from './Sidebar.module.css';
import { RUBROS } from '@/lib/navegacion';
import { armarMenu, enPantalla, seccionActiva } from '@/lib/menu';
import { esAdmin, ROL_ETIQUETA } from '@/lib/permisos';

const CLAVE_PLEGADO = 'menuPlegado';
const ANCHO = { abierto: '268px', plegado: '92px' };

function useMedia(consulta) {
  const [coincide, setCoincide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(consulta);
    const actualizar = () => setCoincide(mq.matches);
    actualizar();
    mq.addEventListener('change', actualizar);
    return () => mq.removeEventListener('change', actualizar);
  }, [consulta]);
  return coincide;
}

function IconoMenu({ d }) {
  return (
    <svg className={styles.icono} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  );
}

// Cabecera: en qué negocio estás y, si tenés más de uno, cambiar.
function Local({ negocio, detalle, puedeCambiar }) {
  const [abierto, setAbierto] = useState(false);
  const [locales, setLocales] = useState(null);

  const cara = (
    <>
      <span className={styles.marca}><Marca size={40} /></span>
      <span className={styles.localTexto}>
        <span className={styles.localNombre}>{negocio.nombre}</span>
        <span className={styles.localDetalle}>{detalle}</span>
      </span>
    </>
  );
  if (!puedeCambiar) return <div className={styles.local}>{cara}</div>;

  const alAbrir = async (valor) => {
    setAbierto(valor);
    if (!valor || locales) return;
    const res = await fetch('/api/negocios').catch(() => null);
    const data = res?.ok ? await res.json().catch(() => []) : [];
    setLocales(Array.isArray(data) ? data : []);
  };

  const elegir = async (id) => {
    const res = await fetch(`/api/negocios/${id}`, { method: 'POST' }).catch(() => null);
    // Recarga completa: todo lo que está en pantalla es de otro negocio.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (res?.ok) window.location.assign('/dashboard');
  };

  const otros = (locales || []).filter((l) => l.id !== negocio.id);

  return (
    <Popover
      open={abierto}
      onOpenChange={alAbrir}
      renderTrigger={<button type="button" className={styles.local} aria-label={`${negocio.nombre}. Cambiar de local`} />}
      trigger={<>{cara}<Icono nombre="chevronDown" size={18} className={styles.flecha} /></>}
    >
      <div className={styles.menu}>
        {locales === null && <p className={styles.menuNota}>Buscando tus locales…</p>}
        {locales && otros.length === 0 && <p className={styles.menuNota}>Es tu único local.</p>}
        {otros.map((l) => (
          <button key={l.id} type="button" className={styles.menuItem} onClick={() => elegir(l.id)}>
            <Icono nombre="store" size={18} /> {l.nombre}
          </button>
        ))}
        <Link href="/home" className={styles.menuItem} onClick={() => setAbierto(false)}>
          <Icono nombre="settings" size={18} /> Administrar mis locales
        </Link>
      </div>
    </Popover>
  );
}

// El botón grande. Con una sola opción va directo; con dos, pregunta cuál.
function Accion({ accion, className, side, align }) {
  const [abierto, setAbierto] = useState(false);
  const cara = (
    <>
      <span className={styles.accionMas}><Icono nombre="plus" size={20} strokeWidth={2.5} /></span>
      <span>{accion.label}</span>
    </>
  );
  if (accion.opciones.length === 1) {
    const unica = accion.opciones[0];
    if (unica.abre === 'cobro') {
      return <button type="button" className={className} onClick={() => abrirCobro()}>{cara}</button>;
    }
    return <Link href={unica.href} className={className}>{cara}</Link>;
  }
  return (
    <Popover open={abierto} onOpenChange={setAbierto} side={side} align={align} renderTrigger={<button type="button" className={className} />} trigger={cara}>
      <div className={styles.menu}>
        {accion.opciones.map((o) => {
          const contenido = (
            <>
              <Icono nombre={o.href === '/cobros' ? 'cash' : 'package'} size={22} />
              <span className={styles.menuDoble}><strong>{o.label}</strong>{o.detalle}</span>
            </>
          );
          // Cobrar abre el panel de cobro encima de la pantalla actual, sin navegar.
          return o.abre === 'cobro' ? (
            <button key={o.href} type="button" className={styles.menuItem} onClick={() => { setAbierto(false); abrirCobro(); }}>
              {contenido}
            </button>
          ) : (
            <Link key={o.href} href={o.href} className={styles.menuItem} onClick={() => setAbierto(false)}>
              {contenido}
            </Link>
          );
        })}
      </div>
    </Popover>
  );
}

function OpcionesCuenta({ ajustes, esEmpleado, onElegir, onSalir }) {
  return (
    <>
      <Link href="/perfil" className={styles.menuItem} onClick={onElegir}><Icono nombre="user" size={18} /> Mi cuenta</Link>
      {ajustes && (
        <Link href={ajustes.href} className={styles.menuItem} onClick={onElegir}><Icono nombre="settings" size={18} /> Ajustes del negocio</Link>
      )}
      {!esEmpleado && (
        <Link href="/home" className={styles.menuItem} onClick={onElegir}><Icono nombre="store" size={18} /> Mis locales</Link>
      )}
      <ThemeToggle variant="sidebar" showLabel className={styles.menuItem} />
      <button type="button" className={`${styles.menuItem} ${styles.salir}`} onClick={onSalir}>
        <Icono nombre="arrowLeft" size={18} /> Cerrar sesión
      </button>
    </>
  );
}

export default function Sidebar({ negocio, usuario, miembro }) {
  const pathname = usePathname();
  const router = useRouter();
  const esMobile = useMedia('(max-width: 768px)');
  const pantallaChica = useMedia('(max-width: 1100px)');
  // null = no eligió: se pliega solo en pantallas chicas.
  const [preferencia, setPreferencia] = useState(null);
  const [masAbierto, setMasAbierto] = useState(false);
  const [cuentaAbierta, setCuentaAbierta] = useState(false);

  const menu = useMemo(() => armarMenu(negocio, miembro), [negocio, miembro]);
  const activa = seccionActiva(menu.secciones, pathname);
  const esEmpleado = !!miembro && !esAdmin(miembro);
  const plegado = !esMobile && (preferencia ?? pantallaChica);

  useEffect(() => {
    const guardado = localStorage.getItem(CLAVE_PLEGADO);
    if (guardado) setPreferencia(guardado === 'si');
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty('--sidebar-w', plegado ? ANCHO.plegado : ANCHO.abierto);
  }, [plegado]);

  function alternar() {
    localStorage.setItem(CLAVE_PLEGADO, plegado ? 'no' : 'si');
    setPreferencia(!plegado);
  }

  async function salir() {
    setMasAbierto(false);
    setCuentaAbierta(false);
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const detalle = usuario?.email === 'demo@ltmanager.com'
    ? 'Cuenta de prueba'
    : RUBROS.find((r) => r.key === negocio.rubro)?.label;
  const nombre = usuario?.nombre?.trim() || 'Mi cuenta';
  const rol = miembro ? ROL_ETIQUETA[miembro.rol] : ROL_ETIQUETA.DUENIO;

  const seccionLink = (s, corto) => {
    const aqui = activa?.id === s.id;
    return (
      <Link
        key={s.id}
        href={s.href}
        className={`${styles.item} ${aqui ? styles.activo : ''}`}
        aria-current={aqui ? 'page' : undefined}
        data-agente={`nav${s.href}`}
        data-agente-texto={s.id === 'milo' ? 'Asistente' : s.label}
        onClick={() => setMasAbierto(false)}
      >
        {s.id === 'milo' ? <CaraMilo className={`${styles.icono} ${styles.caraMilo}`} /> : <IconoMenu d={s.icon} />}
        <span className={styles.texto}>{corto ? s.corto : s.label}</span>
      </Link>
    );
  };

  // Una pantalla suelta (las de Negocio en la hoja del celular).
  const pantallaLink = (i) => (
    <Link
      key={i.key}
      href={i.href}
      className={`${styles.item} ${enPantalla(pathname, i.href) ? styles.activo : ''}`}
      aria-current={enPantalla(pathname, i.href) ? 'page' : undefined}
      data-agente={`nav${i.href}`}
      data-agente-texto={i.label}
      onClick={() => setMasAbierto(false)}
    >
      <IconoMenu d={i.icon} />
      <span className={styles.texto}>{i.label}</span>
    </Link>
  );

  if (esMobile) {
    // Celular: las secciones abajo, con Cobrar en el medio. Negocio abre una hoja
    // con sus pantallas, la búsqueda y la cuenta (no hay "Más").
    const negocioSec = menu.secciones.find((s) => s.id === 'negocio');
    const barra = menu.secciones.filter((s) => s !== negocioSec);
    const hojaActiva = activa?.id === 'negocio';

    return (
      <aside className={styles.barra} data-agente-destinos={JSON.stringify(menu.destinos)}>
        <nav className={styles.barraNav} aria-label="Secciones">
          {barra.slice(0, 2).map((s) => seccionLink(s, true))}
          {menu.accion && <Accion accion={{ ...menu.accion, label: menu.accion.opciones[0].label }} className={styles.accionBarra} side="top" align="center" />}
          {barra.slice(2).map((s) => seccionLink(s, true))}
          <button type="button" className={`${styles.item} ${hojaActiva ? styles.activo : ''}`} onClick={() => setMasAbierto(true)} aria-haspopup="dialog">
            {negocioSec ? <IconoMenu d={negocioSec.icon} /> : <Icono nombre="user" size={24} className={styles.icono} />}
            <span className={styles.texto}>{negocioSec ? negocioSec.corto : 'Cuenta'}</span>
          </button>
        </nav>

        {masAbierto && (
          <div className={styles.velo} onClick={() => setMasAbierto(false)} role="dialog" aria-modal="true" aria-label={negocioSec ? negocioSec.label : 'Cuenta'}>
            <div className={styles.hoja} onClick={(e) => e.stopPropagation()}>
              <div className={styles.hojaCab}>
                <span className={styles.hojaTitulo}>{negocio.nombre}</span>
                <button type="button" className={styles.cerrar} onClick={() => setMasAbierto(false)} aria-label="Cerrar"><Icono nombre="x" /></button>
              </div>
              <button type="button" className={styles.hojaBuscar} onClick={() => { setMasAbierto(false); openCommandPalette(); }}>
                <Icono nombre="search" size={20} /> Buscar
              </button>
              {negocioSec && <div className={styles.hojaSecciones}>{negocioSec.pestanias.map(pantallaLink)}</div>}
              <div className={styles.hojaCuenta}>
                <OpcionesCuenta ajustes={menu.ajustes} esEmpleado={esEmpleado} onElegir={() => setMasAbierto(false)} onSalir={salir} />
              </div>
            </div>
          </div>
        )}
      </aside>
    );
  }

  return (
    <aside className={`${styles.lateral} ${plegado ? styles.plegado : ''}`} data-agente-destinos={JSON.stringify(menu.destinos)}>
      <Local negocio={negocio} detalle={detalle} puedeCambiar={!esEmpleado} />

      <div className={styles.utiles}>
        <button type="button" className={styles.buscar} onClick={() => openCommandPalette()} aria-label="Buscar" title="Buscar (Ctrl+K)">
          <Icono nombre="search" size={19} />
          <span className={styles.buscarTexto}>Buscar</span>
        </button>
        <Campana colapsado />
      </div>

      {menu.accion && <Accion accion={plegado ? { ...menu.accion, label: menu.accion.opciones[0].label } : menu.accion} className={styles.accion} side={plegado ? 'right' : 'bottom'} />}

      <nav className={styles.nav} aria-label="Secciones">
        {menu.secciones.map((s) => seccionLink(s, plegado))}
      </nav>

      <div className={styles.pie}>
        <Popover
          open={cuentaAbierta}
          onOpenChange={setCuentaAbierta}
          side={plegado ? 'right' : 'top'}
          align={plegado ? 'end' : 'start'}
          renderTrigger={<button type="button" className={styles.cuenta} aria-label={`${nombre}. Cuenta y ajustes`} />}
          trigger={(
            <>
              <span className={styles.inicial} aria-hidden="true">{nombre.charAt(0).toUpperCase()}</span>
              <span className={styles.cuentaTexto}>
                <span className={styles.cuentaNombre}>{nombre}</span>
                <span className={styles.localDetalle}>{rol}</span>
              </span>
            </>
          )}
        >
          <div className={styles.menu}>
            <OpcionesCuenta ajustes={menu.ajustes} esEmpleado={esEmpleado} onElegir={() => setCuentaAbierta(false)} onSalir={salir} />
          </div>
        </Popover>
        <button type="button" className={styles.plegar} onClick={alternar} aria-label={plegado ? 'Agrandar el menú' : 'Achicar el menú'} title={plegado ? 'Agrandar el menú' : 'Achicar el menú'}>
          <Icono nombre={plegado ? 'chevronRight' : 'chevronLeft'} size={20} />
        </button>
      </div>
    </aside>
  );
}
