'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import Icono from '@/components/ui/Icono';
import Marca from '@/components/ui/Marca';
import CaraMilo from '@/components/ui/CaraMilo';
import Popover from '@/components/ui/Popover';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { openCommandPalette } from '@/components/ui/CommandPalette';
import { abrirAtajos, escucharNuevo, hacerAccion, tocarMilo, useMiloBarra } from '@/lib/accionesRapidas';
import { abrirAlLado, alternarDividida, rutaDividible } from '@/lib/dividir';
import { alternarFormaMilo, useFormaMilo } from '@/lib/formaMiloElegida';
import { alternarLetra, letraGrande } from '@/lib/letra';
import Campana from './Campana';
import styles from './Sidebar.module.css';
import { RUBROS } from '@/lib/navegacion';
import { armarMenu, enPantalla, seccionActiva } from '@/lib/menu';
import { esAdmin, ROL_ETIQUETA } from '@/lib/permisos';

const CLAVE_PLEGADO = 'menuPlegado';
const CLAVE_DESPLEGADAS = 'menuDesplegadas';
// La letra que abre cada acción (ver Atajos.jsx).
const TECLA = { cobrar: 'C', turno: 'T', vender: 'V', gasto: 'G', cliente: 'U' };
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

// El botón grande: lo que se hace varias veces por día, sin cambiar de pantalla.
function Nuevo({ acciones, movil, plegado }) {
  const [abierto, setAbierto] = useState(false);
  const router = useRouter();
  const elegir = (fn) => () => { setAbierto(false); fn(); };
  useEffect(() => escucharNuevo(() => setAbierto(true)), []);
  return (
    <Popover
      open={abierto}
      onOpenChange={setAbierto}
      side={movil ? 'top' : plegado ? 'right' : 'bottom'}
      align={movil ? 'center' : 'start'}
      renderTrigger={<button type="button" className={movil ? styles.accionBarra : styles.accion} data-agente="nuevo" data-agente-texto="Nuevo" title={movil ? undefined : 'Nuevo (N)'} />}
      trigger={(
        <>
          <span className={styles.accionMas}><Icono nombre="plus" size={20} strokeWidth={2.5} /></span>
          <span>Nuevo</span>
        </>
      )}
    >
      <div className={styles.menu}>
        {acciones.map((a) => (
          <button key={a.id} type="button" className={styles.menuItem} onClick={elegir(() => hacerAccion(a, router))}>
            <Icono nombre={a.icono} size={20} /> {a.label}
            {!movil && TECLA[a.id] && <kbd className={styles.tecla}>{TECLA[a.id]}</kbd>}
          </button>
        ))}
        {movil && (
          <>
            <button type="button" className={styles.menuItem} onClick={elegir(openCommandPalette)}>
              <Icono nombre="search" size={20} /> Buscar
            </button>
            <button type="button" className={styles.menuItem} onClick={elegir(tocarMilo)}>
              <CaraMilo className={`${styles.icono} ${styles.caraMilo}`} /> Pedirle a Milo
            </button>
          </>
        )}
      </div>
    </Popover>
  );
}

function OpcionesPanel({ onElegir }) {
  const forma = useFormaMilo();
  const [grande, setGrande] = useState(false);
  useEffect(() => { setGrande(letraGrande()); }, []);
  return (
    <>
      <button type="button" className={styles.menuItem} aria-pressed={grande} onClick={() => { alternarLetra(); setGrande(letraGrande()); }}>
        <Icono nombre="eye" size={18} /> {grande ? 'Letra normal' : 'Letra más grande'}
      </button>
      <button type="button" className={styles.menuItem} onClick={alternarFormaMilo}>
        <Icono nombre="sparkles" size={18} /> {forma === 'rubro' ? 'Milo redondo' : 'Milo de tu rubro'}
      </button>
      <button type="button" className={`${styles.menuItem} ${styles.soloEscritorio}`} onClick={() => { onElegir?.(); abrirAtajos(); }}>
        <Icono nombre="info" size={18} /> Atajos de teclado <kbd className={styles.tecla}>?</kbd>
      </button>
    </>
  );
}

export function OpcionesCuenta({ ajustes, esEmpleado, onElegir, onSalir }) {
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
      <OpcionesPanel onElegir={onElegir} />
      <button type="button" className={`${styles.menuItem} ${styles.salir}`} onClick={onSalir}>
        <Icono nombre="arrowLeft" size={18} /> Cerrar sesión
      </button>
    </>
  );
}

export default function Sidebar({ negocio, usuario, miembro }) {
  const pathname = usePathname();
  const ver = useSearchParams().get('ver');
  const actual = ver ? `${pathname}?ver=${ver}` : pathname;
  const router = useRouter();
  const esMobile = useMedia('(max-width: 768px)');
  const pantallaChica = useMedia('(max-width: 1100px)');
  // null = no eligió: se pliega solo en pantallas chicas.
  const [preferencia, setPreferencia] = useState(null);
  const [cuentaAbierta, setCuentaAbierta] = useState(false);

  const menu = useMemo(() => armarMenu(negocio, miembro), [negocio, miembro]);
  const milo = useMiloBarra();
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

  // Qué secciones muestran sus pantallas. Si no la tocaste, se abre la actual.
  const [desplegadas, setDesplegadas] = useState({});
  useEffect(() => {
    try { setDesplegadas(JSON.parse(localStorage.getItem(CLAVE_DESPLEGADAS)) || {}); } catch {}
  }, []);
  const desplegar = (id, valor) => setDesplegadas((antes) => {
    const nuevo = { ...antes, [id]: valor };
    localStorage.setItem(CLAVE_DESPLEGADAS, JSON.stringify(nuevo));
    return nuevo;
  });
  const pantallasDe = (s) => (s.id === 'negocio' ? menu.grupos.flatMap((g) => g.pantallas) : s.vistas || s.pestanias);

  const alCostado = (href, texto) => rutaDividible(href) && (
    <button type="button" className={styles.lado} onClick={() => abrirAlLado(href)} aria-label={`Ver ${texto} al costado`} title="Ver al costado (Alt + clic)">
      <Icono nombre="dividir" size={16} />
    </button>
  );

  const seccionCompleta = (s) => {
    const hijas = pantallasDe(s);
    const ver = hijas.length > 1;
    const abierta = ver && (desplegadas[s.id] ?? activa?.id === s.id);
    return (
      <Fragment key={s.id}>
        {s.id === 'negocio' && <hr className={styles.corte} />}
        <div className={styles.fila}>
          {seccionLink(s, false)}
          {alCostado(s.href, s.label)}
          {ver && (
            <button type="button" className={styles.desplegar} onClick={() => desplegar(s.id, !abierta)} aria-expanded={abierta} aria-label={`Pantallas de ${s.label}`}>
              <Icono nombre="chevronDown" size={16} />
            </button>
          )}
        </div>
        {abierta && (
          <div className={styles.hijas}>
            {hijas.map((p) => {
              const aqui = enPantalla(pathname, p.href.split('?')[0]) && (s.vistas ? p.href === actual : true);
              return (
                <div key={p.key} className={styles.fila}>
                  <Link href={p.href} className={`${styles.hija} ${aqui ? styles.hijaActiva : ''}`} aria-current={aqui ? 'page' : undefined}>{p.label}</Link>
                  {alCostado(p.href, p.label)}
                </div>
              );
            })}
          </div>
        )}
      </Fragment>
    );
  };

  const seccionLink = (s, corto) => {
    const aqui = activa?.id === s.id;
    return (
      <Link
        key={s.id}
        href={s.href}
        className={`${styles.item} ${aqui ? styles.activo : ''}`}
        aria-current={aqui ? 'page' : undefined}
        data-agente={`nav${s.href}`}
        data-agente-texto={s.label}
      >
        <IconoMenu d={s.icon} />
        <span className={styles.texto}>{corto ? s.corto : s.label}</span>
      </Link>
    );
  };

  if (esMobile) {
    // Celular: las secciones abajo, con "+" en el medio. La cuenta está en Negocio.
    const mitad = Math.min(2, menu.secciones.length);
    const tieneNegocio = menu.secciones.some((s) => s.id === 'negocio');
    return (
      <aside className={styles.barra} data-agente-destinos={JSON.stringify(menu.destinos)}>
        <nav className={styles.barraNav} aria-label="Secciones">
          {menu.secciones.slice(0, mitad).map((s) => seccionLink(s, true))}
          <Nuevo acciones={menu.acciones} movil />
          {menu.secciones.slice(mitad).map((s) => seccionLink(s, true))}
          {!tieneNegocio && (
            <Link href="/negocio" className={`${styles.item} ${pathname === '/negocio' ? styles.activo : ''}`} aria-current={pathname === '/negocio' ? 'page' : undefined}>
              <Icono nombre="user" size={24} className={styles.icono} />
              <span className={styles.texto}>Cuenta</span>
            </Link>
          )}
        </nav>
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
        <button type="button" className={styles.dividir} onClick={alternarDividida} data-agente="dividir" data-agente-texto="Dividir pantalla" aria-label="Dividir pantalla" title="Dividir pantalla (D)">
          <Icono nombre="dividir" size={19} />
        </button>
        <Campana colapsado />
      </div>

      {menu.acciones.length > 0 && <Nuevo acciones={menu.acciones} plegado={plegado} />}

      <nav className={styles.nav} aria-label="Secciones">
        {menu.secciones.map((s) => (plegado ? (
          <Fragment key={s.id}>
            {s.id === 'negocio' && <hr className={styles.corte} />}
            {seccionLink(s, true)}
          </Fragment>
        ) : seccionCompleta(s)))}
      </nav>

      {!pathname.startsWith('/ia') && (
        <button type="button" className={`${styles.item} ${milo.abierto ? styles.activo : ''}`} aria-expanded={milo.abierto} onClick={tocarMilo}>
          <CaraMilo className={`${styles.icono} ${styles.caraMilo}`} />
          <span className={styles.texto}>Milo</span>
          {milo.avisos > 0 && <span className={styles.conteo} aria-label={`${milo.avisos} cosas para mirar`}>{milo.avisos}</span>}
        </button>
      )}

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
