'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Icono from '@/components/ui/Icono';
import Campana from './Campana';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { openCommandPalette } from '@/components/ui/CommandPalette';
import styles from './Sidebar.module.css';
import { itemsDelNegocio, RUBROS, rubroIcono, GRUPOS, grupoDe } from '@/lib/navegacion';
import { itemsDelNegocioFiltrados, esAdmin, ROL_ETIQUETA } from '@/lib/permisos';

function useMobile() {
  const [esMobile, setEsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const update = () => setEsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return esMobile;
}

function useLaptopChica() {
  const [esLaptopChica, setEsLaptopChica] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 769px) and (max-width: 1100px)');
    const update = () => setEsLaptopChica(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return esLaptopChica;
}

export default function Sidebar({ negocio, usuario, miembro }) {
  const pathname = usePathname();
  const router = useRouter();
  const items = itemsDelNegocioFiltrados(itemsDelNegocio(negocio), miembro);
  const rubro = RUBROS.find((r) => r.key === negocio?.rubro);
  const esEmpleado = !!miembro && !esAdmin(miembro);
  const esMobile = useMobile();
  const esLaptopChica = useLaptopChica();
  const [masAbierto, setMasAbierto] = useState(false);
  const [colapsado, setColapsado] = useState(() => {
    if (typeof window !== 'undefined') {
      const guardado = localStorage.getItem('sidebarColapsado');
      if (guardado !== null) return JSON.parse(guardado);
    }
    return false;
  });

  useEffect(() => {
    if (esLaptopChica) {
      setColapsado(true);
    }
  }, [esLaptopChica]);

  useEffect(() => {
    localStorage.setItem('sidebarColapsado', JSON.stringify(colapsado));
    document.documentElement.style.setProperty('--sidebar-w', colapsado ? '64px' : '220px');
  }, [colapsado]);

  // En mobile: 5 módulos a la vista, el resto en "Más"
  const MAX_VISIBLES = 6;
  let navItems = items;
  let masItems = [];
  if (esMobile && items.length > MAX_VISIBLES) {
    navItems = items.slice(0, MAX_VISIBLES - 1);
    masItems = items.slice(MAX_VISIBLES - 1);
  }

  function handleLogout() {
    setMasAbierto(false);
    fetch('/api/auth/logout', { method: 'POST' }).then(() => {
      router.push('/login');
      router.refresh();
    });
  }

  function renderNavItem(item) {
    const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
    return (
      <Link key={item.href} href={item.href} className={`${styles.navItem} ${isActive ? styles.active : ''}`}
        data-agente={`nav${item.href}`} data-agente-texto={item.label}
        onClick={() => setMasAbierto(false)}>
        <svg className={styles.navIcon} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
        </svg>
        <span className={styles.navLabel}>{item.label}</span>
        {isActive && <span className={styles.activeBar} />}
      </Link>
    );
  }

  return (
    <aside className={`${styles.sidebar} ${colapsado && !esMobile ? styles.collapsed : ''}`}>
      {/* Brand */}
      <div className={styles.brand}>
        <div className={styles.brandMark}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.jpg" alt="" className={styles.brandLogo} />
        </div>
        {!colapsado && !esMobile && (
          <div className={styles.brandText}>
            <span className={styles.brandName}>B&T Manager</span>
            <span className={styles.brandSub}>{negocio?.nombre}</span>
          </div>
        )}
      </div>

      {/* Avisos */}
      {!esMobile && <Campana colapsado={colapsado} />}

      {/* Rubro */}
      <div className={styles.rubroBadge}>
        <Icono nombre={rubroIcono(rubro?.key)} size={14} />
        {!colapsado && !esMobile && <span>{rubro?.label}</span>}
      </div>

      {/* Usuario actual + cuenta demo */}
      {!colapsado && !esMobile && esEmpleado && miembro && (
        <div className={styles.demoBadge}>
          <span className={styles.demoPill}>{ROL_ETIQUETA[miembro.rol] || 'Empleado'}</span>
          <span className={styles.demoHint}>{usuario?.nombre}</span>
        </div>
      )}
      {!colapsado && !esMobile && usuario?.email === 'demo@ltmanager.com' && (
        <div className={styles.demoBadge}>
          <span className={styles.demoPill}>DEMO</span>
          <span className={styles.demoHint}>datos de ejemplo</span>
        </div>
      )}

      {/* Buscador rápido (Ctrl+K) */}
      <button
        type="button"
        className={styles.buscarBtn}
        onClick={() => openCommandPalette()}
        aria-label="Buscar (Ctrl+K)"
        title="Buscar (Ctrl+K)"
      >
        <svg className={styles.navIcon} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="8"/>
          <line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        {!colapsado && (
          <>
            <span className={styles.buscarLabel}>Buscar...</span>
            <kbd className={styles.buscarKbd}>⌘K</kbd>
          </>
        )}
      </button>

      {/* Nav */}
      <nav className={styles.nav}>
        {esMobile
          ? navItems.map(renderNavItem)
          : GRUPOS.map((nombre) => {
              const delGrupo = navItems.filter((item) => grupoDe(item.key) === nombre);
              if (!delGrupo.length) return null;
              return (
                <div key={nombre} className={styles.grupo}>
                  {!colapsado && <span className={styles.grupoLabel}>{nombre}</span>}
                  {delGrupo.map(renderNavItem)}
                </div>
              );
            })}
        {masItems.length > 0 && (
          <button className={`${styles.navItem} ${styles.masBtn}`} onClick={() => setMasAbierto(true)} aria-label="Ver más secciones">
            <svg className={styles.navIcon} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z" />
            </svg>
            {!colapsado && <span className={styles.navLabel}>Más</span>}
          </button>
        )}
      </nav>

      {/* Toggle colapsar (solo desktop/laptop) */}
      {!esMobile && (
        <button
          className={styles.toggleCollapse}
          onClick={() => setColapsado(!colapsado)}
          aria-label={colapsado ? 'Expandir sidebar' : 'Colapsar sidebar'}
          title={colapsado ? 'Expandir' : 'Colapsar'}
        >
          <svg className={styles.navIcon} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
            <path strokeLinecap="round" strokeLinejoin="round" d={colapsado ? 'M9 5l7 7-7 7' : 'M15 19l-7-7 7-7'} />
          </svg>
        </button>
      )}

      {/* Footer */}
      {!esMobile && (
        <div className={styles.sidebarFooter}>
          <div style={{ marginBottom: colapsado ? 0 : 'var(--sp-2)', display: 'flex', justifyContent: colapsado ? 'center' : 'stretch' }}>
            <ThemeToggle variant={colapsado ? 'compact' : 'sidebar'} showLabel={!colapsado} />
          </div>
          {!colapsado && (
            <>
              {!esEmpleado && (
                <Link href="/home" className={styles.negociosLink}>
                  Mis negocios
                </Link>
              )}
              <Link href="/perfil" className={styles.negociosLink}>
                Mi cuenta
              </Link>
              <button onClick={handleLogout} className={styles.logoutBtn}>
                Cerrar sesión
              </button>
            </>
          )}
        </div>
      )}

      {/* Menú "Más" (mobile) */}
      {masAbierto && (
        <div className={styles.masOverlay} onClick={() => setMasAbierto(false)} role="dialog" aria-modal="true">
          <div className={styles.masPanel} onClick={(e) => e.stopPropagation()}>
            <div className={styles.masHeader}>
              <span className={styles.masTitle}>Todas las secciones</span>
              <button className={styles.masClose} onClick={() => setMasAbierto(false)} aria-label="Cerrar"><Icono nombre="x" /></button>
            </div>
            <nav className={styles.masNav}>
              <button
                type="button"
                className={styles.masBuscarBtn}
                onClick={() => {
                  setMasAbierto(false);
                  openCommandPalette();
                }}
              >
                <Icono nombre="search" size={18} />
                <span>Buscar en todo el negocio...</span>
              </button>
              {masItems.map(renderNavItem)}
            </nav>
            <div className={styles.masFooter}>
              <div style={{ marginBottom: 'var(--sp-2)', width: '100%' }}>
                <ThemeToggle variant="sidebar" showLabel />
              </div>
              {!esEmpleado && (
                <Link href="/home" className={styles.negociosLink} onClick={() => setMasAbierto(false)}>
                  Mis negocios
                </Link>
              )}
              <Link href="/perfil" className={styles.negociosLink} onClick={() => setMasAbierto(false)}>
                Mi cuenta
              </Link>
              <button onClick={handleLogout} className={styles.logoutBtn}>
                Cerrar sesión
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
