'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { infoRubro } from '@/lib/rubros';
import Icono from '@/components/ui/Icono';
import Picto from '@/components/ui/Picto';
import ThemeToggle from '@/components/ui/ThemeToggle';
import Carrusel from './Carrusel';
import Encabezado from './Encabezado';
import Reserva from './Reserva';
import Exito from './Exito';
import Pedido from './Pedido';
import Presupuesto from './Presupuesto';
import Lateral from './Lateral';
import PreguntasFrecuentes from './PreguntasFrecuentes';
import DatosEstructurados from './DatosEstructurados';
import { GUARDADO, estadoAhora, tintaSobre } from './utilidades';
import styles from './negocio.module.css';
import tonos from './tonos.module.css';
import piezas from './piezas.module.css';

// Página pública de un negocio. Este archivo solo carga los datos y arma las
// piezas; cada parte vive en su componente:
//   Carrusel (fotos) · Encabezado (identidad y contacto) · Reserva / Pedido /
//   Presupuesto (según el rubro) · PreguntasFrecuentes · Lateral (horarios y datos).
export default function NegocioPublicoPage() {
  const { negocioId } = useParams();
  const [datos, setDatos] = useState(null);
  const [errorCarga, setErrorCarga] = useState('');
  const [confirmada, setConfirmada] = useState(null);
  const [nombre, setNombre] = useState('');
  // Vista previa: el editor de "Tu página" la muestra en un marco y le manda el
  // borrador por mensaje, así el dueño ve los cambios antes de guardarlos.
  const [previa, setPrevia] = useState(false);
  const [borrador, setBorrador] = useState(null);

  useEffect(() => {
    let activo = true;
    const enMarco = window.parent !== window;
    const esPrevia = enMarco && new URLSearchParams(window.location.search).get('previa') === '1';
    setPrevia(esPrevia);
    try {
      const g = JSON.parse(localStorage.getItem(GUARDADO) || 'null');
      if (g?.nombre) setNombre(g.nombre);
    } catch {
      /* sin datos guardados */
    }
    fetch(`/api/publico/${negocioId}/datos${esPrevia ? '?previa=1' : ''}`)
      .then((r) => r.json())
      .then((d) => {
        if (!activo) return;
        if (d.error) setErrorCarga(d.error);
        else setDatos(d);
      })
      .catch(() => activo && setErrorCarga('No pudimos cargar el negocio. Revisá tu conexión.'));
    return () => {
      activo = false;
    };
  }, [negocioId]);

  useEffect(() => {
    if (!previa || !datos) return undefined;
    const recibir = (e) => {
      if (e.origin !== window.location.origin || e.data?.tipo !== 'bt-previa') return;
      setBorrador(e.data);
    };
    window.addEventListener('message', recibir);
    // Avisa que está lista: el editor responde con el borrador actual.
    window.parent.postMessage({ tipo: 'bt-previa-lista' }, window.location.origin);
    return () => window.removeEventListener('message', recibir);
  }, [previa, datos]);

  // En pedidos y presupuestos el nombre se recuerda al escribirlo.
  useEffect(() => {
    if (!datos || datos.modo === 'turnos' || nombre.trim().length < 2) return;
    try {
      const g = JSON.parse(localStorage.getItem(GUARDADO) || '{}') || {};
      localStorage.setItem(GUARDADO, JSON.stringify({ ...g, nombre }));
    } catch {
      /* navegador sin almacenamiento */
    }
  }, [datos, nombre]);

  // Lo que se muestra: los datos reales, con el borrador del editor encima.
  const vista = useMemo(() => {
    if (!datos || !borrador) return datos;
    return {
      ...datos,
      pagina: { ...borrador.pagina, fotos: borrador.pagina.fotos ?? datos.pagina.fotos },
      servicios: borrador.servicios ?? datos.servicios,
      productos: borrador.productos ?? datos.productos,
    };
  }, [datos, borrador]);

  const ahora = useMemo(() => (datos ? estadoAhora(datos.horarios, datos.reglas) : null), [datos]);

  const pagina = vista?.pagina;
  const tono = pagina?.tono === 'marca' && !datos?.negocio?.branding?.color ? 'verde' : pagina?.tono || 'verde';
  const marca = datos?.negocio?.branding?.color;
  const estilo = tono === 'marca' ? { '--marca': marca, '--marca-tinta': tintaSobre(marca) } : undefined;
  const raiz = `${styles.pagina} ${tonos.tono}`;

  const barraSuperior = previa ? null : (
    <div className={piezas.barraSuperior}>
      <Link href="/reservar" className={styles.volver}><Icono nombre="arrowLeft" size={16} /> Todos los negocios</Link>
      <ThemeToggle variant="compact" className={piezas.tema} />
    </div>
  );

  if (errorCarga || !datos) {
    return (
      <div className={raiz} data-tono="verde" aria-busy={!errorCarga}>
        {barraSuperior}
        {errorCarga ? (
          <p className={styles.vacio}>{errorCarga}</p>
        ) : (
          <div className={styles.esqueleto}>
            <span />
            <span />
            <span />
          </div>
        )}
      </div>
    );
  }

  const rubro = infoRubro(datos.negocio.rubro);
  const modo = datos.modo || 'turnos';
  const mapa = pagina.direccion
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${pagina.direccion}${pagina.zona ? `, ${pagina.zona}` : ''}`)}`
    : '';

  return (
    <div className={raiz} data-tono={tono} style={estilo}>
      {barraSuperior}

      {confirmada ? (
        <Exito confirmada={confirmada} direccion={pagina.direccion} onOtro={() => setConfirmada(null)} />
      ) : (
        <>
          {pagina.aviso && (
            <p className={piezas.aviso} role="note">
              <Picto nombre="megafono" size={20} />
              <span>{pagina.aviso.texto}</span>
            </p>
          )}

          <Carrusel fotos={pagina.fotos} negocioId={datos.negocio.id} nombre={datos.negocio.nombre} estilo={pagina.portada} />

          <Encabezado negocio={datos.negocio} rubro={rubro} pagina={pagina} ahora={ahora} conFotos={pagina.fotos.length > 0} mapa={mapa} />

          <div className={styles.cuerpo}>
            <main className={styles.principal}>
              {modo === 'turnos' ? (
                <Reserva
                  datos={vista}
                  previa={previa}
                  onConfirmada={(c) => {
                    setConfirmada(c);
                    window.scrollTo({ top: 0 });
                  }}
                />
              ) : (
                <section aria-labelledby="seccion-rubro">
                  <h2 className={styles.seccionTitulo} id="seccion-rubro">{datos.seccion}</h2>
                  {modo === 'consulta' ? (
                    <Presupuesto datos={vista} nombreGuardado={nombre} onNombre={setNombre} />
                  ) : (
                    <Pedido datos={vista} nombreGuardado={nombre} onNombre={setNombre} />
                  )}
                </section>
              )}
              <PreguntasFrecuentes preguntas={pagina.preguntas} />
            </main>

            <Lateral datos={vista} pagina={pagina} mapa={mapa} esTurnos={modo === 'turnos'} />
          </div>
        </>
      )}

      <DatosEstructurados datos={datos} pagina={pagina} />
    </div>
  );
}
