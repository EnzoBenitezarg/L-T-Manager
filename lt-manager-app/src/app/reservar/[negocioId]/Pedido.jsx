'use client';

import { useMemo, useRef, useState } from 'react';
import Icono from '@/components/ui/Icono';
import { linkWhatsapp, mensajePedido } from '@/lib/paginaNegocio';
import styles from './negocio.module.css';

const pesos = (n) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(Number(n) || 0);

// Catálogo con carrito para comercios y mayoristas. El pedido sale por WhatsApp
// ya escrito: el negocio lo lee y lo confirma como hace hoy, sin APIs pagas.
export default function Pedido({ datos, nombreGuardado, onNombre }) {
  const mayorista = datos.modo === 'mayorista';
  const { productos, pagina } = datos;
  const [cantidades, setCantidades] = useState({});
  const [busqueda, setBusqueda] = useState('');
  const [entrega, setEntrega] = useState(mayorista ? 'envio' : 'retiro');
  const [direccion, setDireccion] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [nota, setNota] = useState('');
  const formRef = useRef(null);
  const nombre = nombreGuardado;

  const minimo = useMemo(() => {
    const txt = pagina.ficha.find((f) => f.key === 'pedidoMinimo')?.valor || '';
    return Number(txt.replace(/\D/g, '')) || 0;
  }, [pagina.ficha]);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return q ? productos.filter((p) => p.nombre.toLowerCase().includes(q)) : productos;
  }, [productos, busqueda]);

  const items = productos
    .filter((p) => cantidades[p.id] > 0)
    .map((p) => ({ ...p, cantidad: cantidades[p.id] }));
  const total = items.reduce((a, it) => a + it.precio * it.cantidad, 0);
  const unidades = items.reduce((a, it) => a + it.cantidad, 0);
  const faltaMinimo = minimo > 0 && total > 0 && total < minimo;

  const cambiar = (id, n) => setCantidades((c) => ({ ...c, [id]: Math.max(0, Math.min(999, n)) }));

  const mensaje = mensajePedido({
    negocio: datos.negocio.nombre,
    mayorista,
    items,
    total,
    nombre: nombre.trim(),
    empresa: mayorista ? empresa.trim() : '',
    entrega: entrega === 'retiro' ? 'Retiro en el local' : `Envío a ${direccion.trim() || '(dirección a confirmar)'}`,
    nota: nota.trim(),
  });
  const link = linkWhatsapp(pagina.whatsapp, mensaje);
  const listo = items.length > 0 && nombre.trim().length >= 2 && (entrega === 'retiro' || direccion.trim().length >= 4);

  if (!productos.length) {
    return <p className={styles.vacio}>Este negocio todavía no cargó su catálogo. Escribile por WhatsApp para consultar.</p>;
  }

  return (
    <div className={styles.pedido}>
      {productos.length > 8 && (
        <label className={styles.buscador}>
          <Icono nombre="search" size={18} />
          <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar producto" aria-label="Buscar producto" />
        </label>
      )}

      <ul className={styles.catalogo}>
        {visibles.map((p) => {
          const n = cantidades[p.id] || 0;
          return (
            <li key={p.id} className={`${styles.producto} ${n > 0 ? styles.productoElegido : ''} ${!p.hay ? styles.productoAgotado : ''}`}>
              <span className={styles.productoInfo}>
                <span className={styles.productoNombre}>{p.nombre}</span>
                <span className={styles.productoPrecio}>
                  {pesos(p.precio)}
                  {p.unidad !== 'unidad' && <span className={styles.productoUnidad}> por {p.unidad}</span>}
                  {mayorista && p.precioLista > p.precio && <s className={styles.productoLista}>{pesos(p.precioLista)}</s>}
                </span>
                {!p.hay && <span className={styles.agotado}>Sin stock por ahora</span>}
              </span>
              {p.hay &&
                (n === 0 ? (
                  <button type="button" className={styles.agregar} onClick={() => cambiar(p.id, 1)} aria-label={`Agregar ${p.nombre}`}>
                    <Icono nombre="plus" size={18} /> Agregar
                  </button>
                ) : (
                  <span className={styles.contadorCant} role="group" aria-label={`Cantidad de ${p.nombre}`}>
                    <button type="button" onClick={() => cambiar(p.id, n - 1)} aria-label="Uno menos">
                      <Icono nombre={n === 1 ? 'trash' : 'minus'} size={16} />
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max="999"
                      value={n}
                      onChange={(e) => cambiar(p.id, Number(e.target.value) || 0)}
                      aria-label="Cantidad"
                    />
                    <button type="button" onClick={() => cambiar(p.id, n + 1)} aria-label="Uno más">
                      <Icono nombre="plus" size={16} />
                    </button>
                  </span>
                ))}
            </li>
          );
        })}
        {visibles.length === 0 && <li className={styles.vacio}>No hay productos que coincidan con “{busqueda}”.</li>}
      </ul>

      {items.length > 0 && (
        <form ref={formRef} className={styles.checkout} onSubmit={(e) => e.preventDefault()}>
          <h3 className={styles.checkoutTitulo}>Tu pedido</h3>
          <ul className={styles.ticket}>
            {items.map((it) => (
              <li key={it.id}>
                <span>
                  {it.cantidad} {it.unidad !== 'unidad' ? it.unidad : '×'} {it.nombre}
                </span>
                <span>{pesos(it.precio * it.cantidad)}</span>
              </li>
            ))}
            <li className={styles.ticketTotal}>
              <span>Total aproximado</span>
              <span>{pesos(total)}</span>
            </li>
          </ul>
          {faltaMinimo && (
            <p className={styles.aviso}>
              <Icono nombre="alert" size={16} /> El pedido mínimo es {pesos(minimo)}. Te faltan {pesos(minimo - total)}.
            </p>
          )}

          <label className={styles.campo}>
            <span>{mayorista ? 'Tu nombre o el del comercio' : 'Tu nombre'}</span>
            <input value={nombre} onChange={(e) => onNombre(e.target.value)} autoComplete="name" maxLength={80} placeholder="Ej: Juana Pérez" required />
          </label>
          {mayorista && (
            <label className={styles.campo}>
              <span>Razón social o CUIT (para la factura, opcional)</span>
              <input value={empresa} onChange={(e) => setEmpresa(e.target.value)} maxLength={80} placeholder="Ej: Kiosco Ana, 20-12345678-9" />
            </label>
          )}
          <div className={styles.opcionesEntrega} role="radiogroup" aria-label="Entrega">
            {[
              ['retiro', 'Lo retiro'],
              ['envio', mayorista ? 'Que me lo traigan' : 'Envío a domicilio'],
            ].map(([v, t]) => (
              <label key={v} className={`${styles.opcionEntrega} ${entrega === v ? styles.opcionEntregaActiva : ''}`}>
                <input type="radio" name="entrega" value={v} checked={entrega === v} onChange={() => setEntrega(v)} />
                {t}
              </label>
            ))}
          </div>
          {entrega === 'envio' && (
            <label className={styles.campo}>
              <span>Dirección de entrega</span>
              <input value={direccion} onChange={(e) => setDireccion(e.target.value)} autoComplete="street-address" maxLength={140} placeholder="Calle, número y localidad" required />
            </label>
          )}
          <label className={styles.campo}>
            <span>Algo más (opcional)</span>
            <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={200} placeholder="Ej: tocar timbre B, pago con transferencia" />
          </label>

          {link ? (
            <a
              className={`${styles.botonWa} ${!listo ? styles.botonApagado : ''}`}
              href={listo ? link : undefined}
              target="_blank"
              rel="noreferrer"
              aria-disabled={!listo}
              onClick={(e) => {
                if (!listo) {
                  e.preventDefault();
                  formRef.current?.querySelector('input:invalid')?.focus();
                }
              }}
            >
              <Icono nombre="whatsapp" size={20} /> Enviar pedido por WhatsApp
            </a>
          ) : (
            <p className={styles.aviso}>Este negocio todavía no cargó su WhatsApp. Llamalo o pasá por el local.</p>
          )}
          <p className={styles.notaChica}>Se abre WhatsApp con el pedido escrito. El negocio te confirma precio final y entrega.</p>
        </form>
      )}

      {items.length > 0 && (
        <div className={styles.barra} role="region" aria-label="Tu pedido">
          <div className={styles.barraTexto}>
            <span className={styles.barraPrincipal}>{pesos(total)}</span>
            <span className={styles.barraDetalle}>
              {unidades} {unidades === 1 ? 'producto' : 'productos'}
            </span>
          </div>
          <button type="button" className={styles.barraBoton} onClick={() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
            Revisar pedido
          </button>
        </div>
      )}
    </div>
  );
}
