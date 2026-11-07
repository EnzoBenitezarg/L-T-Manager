import React from 'react';
import Link from 'next/link';
import Icono from './Icono';
import Card from './Card';
import EmptyState from './EmptyState';
import { resumenEnPalabras } from '@/lib/reportes';
import styles from './ResumenEnPalabras.module.css';

// Detecta enlaces externos (wa.me, http...) para renderizar <a> en vez de <Link>
function esExterno(href) {
  return /^(https?:)?\/\//.test(href || '');
}

// Envuelve las cifras clave de la frase en <strong> (display + tabular) para que
// el número salte al leer. Los tokens en `destacado` son substrings de `texto`.
function renderearTexto(texto, destacado = []) {
  const partes = [];
  let resto = texto;
  let contador = 0;
  for (const token of destacado) {
    if (!token) continue;
    const i = resto.indexOf(token);
    if (i === -1) continue;
    if (i > 0) partes.push(resto.slice(0, i));
    partes.push(
      <strong key={`f-${contador++}`} className={styles.destacado}>
        {token}
      </strong>
    );
    resto = resto.slice(i + token.length);
  }
  if (resto) partes.push(resto);
  return partes.length ? partes : texto;
}

function Accion({ accion, href }) {
  if (!accion || !href) return null;
  const externo = esExterno(href);
  const content = (
    <>
      {accion}
      <Icono nombre={externo ? 'arrowUpRight' : 'arrowRight'} size={14} />
    </>
  );
  if (externo) {
    return (
      <a className={styles.accion} href={href} target="_blank" rel="noreferrer">
        {content}
      </a>
    );
  }
  return (
    <Link className={styles.accion} href={href}>
      {content}
    </Link>
  );
}

export default function ResumenEnPalabras({ datos = {}, className = '', children }) {
  const items = resumenEnPalabras(datos);

  if (items.length === 0) {
    return (
      <EmptyState
        icono="info"
        titulo="Todavía no hay resumen"
        detalle="Cuando tengas turnos, ventas y movimientos en la semana, acá vas a leer tu negocio en una sola pasada."
      />
    );
  }

  return (
    <section className={`${styles.seccion} ${className}`}>
      <div className={styles.grid}>
        <Card className={`${styles.panel} ${styles.intro}`}>
          <div className={styles.introHead}>
            <span className={styles.icono}>
              <Icono nombre="book" size={18} />
            </span>
            <h2 className={styles.introTitle}>Resumen de tu negocio</h2>
          </div>
          <p className={styles.introTexto}>
            Lo importante de la semana, sin gráficos: la plata que entró, el día que mejor
            trabaja tu agenda y los clientes que conviene retomar.
          </p>
          {children}
        </Card>

        {items.map((item) => (
          <Card key={item.id} className={styles.panel}>
            <div className={styles.encabezado}>
              <span className={styles.icono}>
                <Icono nombre={item.icono} size={18} />
              </span>
              <span className={styles.titulo}>{item.titulo}</span>
            </div>
            <p className={styles.texto}>{renderearTexto(item.texto, item.destacado)}</p>
            <Accion accion={item.accion} href={item.href} />
          </Card>
        ))}
      </div>
    </section>
  );
}