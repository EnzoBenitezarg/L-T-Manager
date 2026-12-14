'use client';

import { useState } from 'react';
import Picto from '@/components/ui/Picto';
import { linkWhatsapp } from '@/lib/paginaNegocio';
import { selloDe } from '@/lib/sellos';
import { iniciales } from './utilidades';
import styles from './negocio.module.css';
import piezas from './piezas.module.css';

// Lo primero que se lee: quién es, si está abierto, cómo contactarlo y qué ofrece.
export default function Encabezado({ negocio, rubro, pagina, ahora, conFotos, mapa }) {
  const [copiado, setCopiado] = useState(false);
  const chatWa = linkWhatsapp(pagina.whatsapp, `Hola ${negocio.nombre}, te escribo desde tu página.`);
  const sellos = (pagina.sellos || []).map(selloDe).filter(Boolean);

  async function compartir() {
    const url = window.location.href.split('?')[0];
    if (navigator.share) {
      try {
        await navigator.share({ title: negocio.nombre, url });
      } catch {
        /* lo cerró */
      }
      return;
    }
    navigator.clipboard?.writeText(url);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1800);
  }

  const acciones = [
    chatWa && { href: chatWa, picto: 'whatsapp', texto: 'WhatsApp', destacada: true },
    pagina.telefono && { href: `tel:${pagina.telefono.replace(/[^\d+]/g, '')}`, picto: 'llamar', texto: 'Llamar', interna: true },
    mapa && { href: mapa, picto: 'mapa', texto: 'Cómo llegar' },
    pagina.instagram && { href: `https://instagram.com/${pagina.instagram}`, picto: 'instagram', texto: 'Instagram' },
    pagina.web && { href: pagina.web, picto: 'globo', texto: 'Sitio web' },
    pagina.email && { href: `mailto:${pagina.email}`, picto: 'mail', texto: 'Email', interna: true },
  ].filter(Boolean);

  return (
    <header className={`${styles.identidad} ${conFotos ? styles.identidadConFotos : ''}`}>
      <div className={styles.identidadFila}>
        {negocio.logo ? (
          // El logo lo sube el dueño en otro tamaño; next/image no suma nada en un cuadro de 80 px.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={negocio.logo} alt="" className={styles.logoImg} />
        ) : pagina.insignia === 'dibujo' ? (
          <span className={styles.logo} aria-hidden="true"><Picto nombre={rubro.categoria} size={30} /></span>
        ) : (
          <span className={`${styles.logo} ${piezas.monograma}`} aria-hidden="true">{iniciales(negocio.nombre)}</span>
        )}
        <div className={styles.identidadTexto}>
          <h1 className={styles.nombre}>{negocio.nombre}</h1>
          <p className={styles.rubro}>
            {rubro.label}
            {pagina.zona ? ` en ${pagina.zona}` : ''}
          </p>
        </div>
      </div>

      {ahora && (
        <p className={`${styles.ahora} ${ahora.abierto ? styles.ahoraAbierto : ''}`}>
          <span className={styles.ahoraPunto} aria-hidden="true" /> {ahora.texto}
        </p>
      )}

      {pagina.descripcion && <p className={styles.sobre}>{pagina.descripcion}</p>}

      <div className={styles.acciones}>
        {acciones.map((a) => (
          <a
            key={a.picto}
            className={`${styles.accion} ${a.destacada ? piezas.accionDestacada : ''}`}
            href={a.href}
            {...(a.interna ? {} : { target: '_blank', rel: 'noreferrer' })}
          >
            <Picto nombre={a.picto} size={19} /> {a.texto}
          </a>
        ))}
        <button type="button" className={styles.accion} onClick={compartir}>
          <Picto nombre="compartir" size={19} /> {copiado ? 'Link copiado' : 'Compartir'}
        </button>
      </div>

      {sellos.length > 0 && (
        <ul className={piezas.sellos} aria-label="Lo que ofrece">
          {sellos.map((s) => (
            <li key={s.key} className={piezas.sello}>
              <span className={piezas.selloPicto}><Picto nombre={s.picto} size={20} /></span>
              {s.label}
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}
