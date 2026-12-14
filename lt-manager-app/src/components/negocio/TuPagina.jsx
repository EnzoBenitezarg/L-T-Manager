'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Icono from '@/components/ui/Icono';
import { toast } from '@/lib/toast';
import {
  LARGO_DESCRIPCION,
  normalizarPagina,
  paginaParaCliente,
  serviciosParaCliente,
  productosParaCliente,
} from '@/lib/paginaNegocio';
import EditorFotos from './pagina/EditorFotos';
import EditorApariencia from './pagina/EditorApariencia';
import EditorSellos from './pagina/EditorSellos';
import EditorPreguntas from './pagina/EditorPreguntas';
import EditorEmpresa from './pagina/EditorEmpresa';
import AgregarServicio from './pagina/AgregarServicio';
import VistaPrevia from './pagina/VistaPrevia';
import h from './HorariosReservas.module.css';
import styles from './TuPagina.module.css';
import e from './EditorPagina.module.css';

const pesos = (n) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(Number(n) || 0);

const borradorDe = (d) => ({ descripcion: d.descripcion, zona: d.zona, pagina: structuredClone(d.pagina) });

// Envuelve cada bloque: el índice salta acá y marca dónde estás.
function Ancla({ id, children }) {
  return (
    <div id={`tp-sec-${id}`} data-seccion={id} className={e.ancla}>
      {children}
    </div>
  );
}

const hoyIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Pantalla "Tu página" (sección propia del menú). Arma los editores, maneja el
// borrador y le pasa a la vista previa lo mismo que vería un cliente. Todo se
// guarda junto con "Guardar cambios", menos las fotos y el alta de servicios,
// que se guardan al momento. Cada editor vive en ./pagina/.
export default function TuPagina() {
  const [datos, setDatos] = useState(null);
  const [borrador, setBorrador] = useState(null);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [previaAbierta, setPreviaAbierta] = useState(false);
  const [seccionActual, setSeccionActual] = useState('');
  const editorRef = useRef(null);

  useEffect(() => {
    let activo = true;
    fetch('/api/pagina')
      .then((r) => r.json())
      .then((d) => {
        if (!activo) return;
        if (d.error) return setError(d.error);
        setDatos(d);
        setBorrador(borradorDe(d));
      })
      .catch(() => activo && setError('No se pudo cargar tu página. Revisá tu conexión.'));
    return () => {
      activo = false;
    };
  }, []);

  const sucio = useMemo(() => datos && borrador && JSON.stringify(borradorDe(datos)) !== JSON.stringify(borrador), [datos, borrador]);

  useEffect(() => {
    if (!sucio) return undefined;
    const aviso = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [sucio]);

  // Lo que ve el cliente con el borrador actual: la vista previa recibe esto.
  const paraPrevia = useMemo(() => {
    if (!datos || !borrador) return null;
    const { rubro } = datos;
    const normal = normalizarPagina(borrador.pagina, rubro.key);
    return {
      pagina: paginaParaCliente({
        pagina: normal,
        rubro: rubro.key,
        descripcion: borrador.descripcion.trim(),
        zona: borrador.zona.trim(),
        fotos: datos.fotos.slice(0, datos.plan?.maxFotos ?? datos.fotos.length),
        completa: datos.plan?.completa !== false,
        hoyIso: hoyIso(),
      }),
      servicios: serviciosParaCliente(datos.servicios, normal.serviciosOcultos),
      productos: productosParaCliente(datos.productos, normal.productosOcultos, rubro.modo),
    };
  }, [datos, borrador]);

  // El índice marca la sección que se está viendo.
  useEffect(() => {
    const raiz = editorRef.current;
    if (!raiz || !datos) return undefined;
    const bloques = [...raiz.querySelectorAll('[data-seccion]')];
    const obs = new IntersectionObserver(
      (entradas) => {
        const visible = entradas.filter((x) => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setSeccionActual(visible.target.dataset.seccion);
      },
      { rootMargin: '-80px 0px -55% 0px' }
    );
    bloques.forEach((b) => obs.observe(b));
    return () => obs.disconnect();
  }, [datos]);

  // Vista previa a pantalla completa (celular): Escape cierra y el fondo no se mueve.
  useEffect(() => {
    if (!previaAbierta) return undefined;
    const cerrar = (ev) => ev.key === 'Escape' && setPreviaAbierta(false);
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', cerrar);
    return () => {
      document.body.style.overflow = antes;
      window.removeEventListener('keydown', cerrar);
    };
  }, [previaAbierta]);

  if (error) return <div className={e.pantalla}><PageHeader title="Tu página" /><div className={h.vacio}>{error}</div></div>;
  if (!datos || !borrador) {
    return (
      <div className={e.pantalla}>
        <PageHeader title="Tu página" subtitle="Lo que ve un cliente cuando abre tu link" />
        <div className={h.vacio}>Cargando tu página…</div>
      </div>
    );
  }

  const editable = datos.puedeEditar;
  const { rubro } = datos;
  const conCatalogo = rubro.modo === 'catalogo' || rubro.modo === 'mayorista';
  const esEmpresa = rubro.categoria === 'empresas' || rubro.modo === 'mayorista';
  const link = typeof window !== 'undefined' ? `${window.location.origin}/reservar/${datos.negocioId}` : '';
  const pagina = borrador.pagina;
  const completa = datos.plan?.completa !== false;

  const setPagina = (cambio) => setBorrador((b) => ({ ...b, pagina: { ...b.pagina, ...cambio } }));
  const setPerfil = (key, valor) => setPagina({ perfil: { ...pagina.perfil, [key]: valor } });
  const setFotos = (fotos) => setDatos((x) => ({ ...x, fotos: typeof fotos === 'function' ? fotos(x.fotos) : fotos }));
  const alternar = (lista, id) => {
    const actual = pagina[lista];
    setPagina({ [lista]: actual.includes(id) ? actual.filter((x) => x !== id) : [...actual, id] });
  };

  async function guardar() {
    setGuardando(true);
    try {
      const r = await fetch('/api/pagina', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(borrador),
      });
      const d = await r.json();
      if (!r.ok) return toast.error(d.error || 'No se pudo guardar');
      setDatos(d);
      setBorrador(borradorDe(d));
      toast.success('Página guardada. Tus clientes ya ven los cambios.');
    } catch {
      toast.error('Error de conexión. Probá de nuevo.');
    } finally {
      setGuardando(false);
    }
  }

  const visiblesS = datos.servicios.filter((s) => !pagina.serviciosOcultos.includes(s.id)).length;
  const visiblesP = datos.productos.filter((p) => !pagina.productosOcultos.includes(p.id)).length;

  // Qué le falta a la página para estar completa (cada punto lleva a su lugar).
  const pendientes = [
    { ok: datos.fotos.length > 0, texto: 'Subí una foto', ir: 'fotos' },
    { ok: borrador.descripcion.trim().length >= 40, texto: 'Contá quiénes son', ir: 'presentacion' },
    { ok: Boolean(pagina.whatsapp.trim()), texto: 'Sumá tu WhatsApp', ir: 'contacto' },
    { ok: rubro.modo !== 'turnos' || Boolean(pagina.direccion.trim()), texto: 'Poné la dirección', ir: 'presentacion' },
    conCatalogo
      ? { ok: visiblesP > 0, texto: 'Mostrá un producto', ir: 'oferta' }
      : { ok: visiblesS > 0, texto: 'Mostrá un servicio', ir: 'oferta' },
    { ok: datos.publico, texto: 'Publicala', href: '/configuracion?tab=horarios' },
  ];
  const listos = pendientes.filter((p) => p.ok).length;

  const secciones = [
    { id: 'fotos', label: 'Fotos' },
    completa && { id: 'apariencia', label: 'Cómo se ve' },
    { id: 'presentacion', label: 'Presentación' },
    { id: 'contacto', label: 'Contacto' },
    completa && { id: 'sellos', label: 'Lo que ofrecés' },
    { id: 'ficha', label: 'Datos útiles' },
    completa && { id: 'preguntas', label: 'Preguntas' },
    completa && { id: 'aviso', label: esEmpresa ? 'Aviso y empresa' : 'Aviso' },
    { id: 'oferta', label: conCatalogo ? 'Productos' : 'Servicios' },
  ].filter(Boolean);

  const irA = (id) => {
    const el = document.getElementById(`tp-sec-${id}`);
    if (!el) return;
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' });
    el.querySelector('input, textarea, button')?.focus({ preventScroll: true });
  };

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Link copiado. Pegalo en tu Instagram o en WhatsApp.');
    } catch {
      toast.error('No se pudo copiar. Seleccioná el link y copialo a mano.');
    }
  }

  return (
    <div className={e.pantalla}>
      <div className={e.grilla}>
        <div className={e.editor} ref={editorRef}>
          <PageHeader title="Tu página" subtitle="Lo que ve un cliente cuando abre tu link" />
          {!editable && (
            <div className={h.soloLectura} role="note">
              <Icono nombre="lock" size={16} />
              <span>Solo el dueño puede cambiar la página del negocio. Vos la podés ver.</span>
            </div>
          )}

          <section className={e.estado} aria-label="Estado de tu página">
            <div className={e.estadoFila}>
              {datos.publico ? (
                <span className={`${e.chip} ${e.chipOk}`}>Publicada</span>
              ) : (
                <span className={`${e.chip} ${e.chipApagada}`}>Sin publicar</span>
              )}
              <span className={e.link} title={link}>{link.replace(/^https?:\/\//, '')}</span>
              <div className={e.acciones}>
                <button type="button" className={`${e.accion} ${e.accionPrincipal} ${e.botonPrevia}`} onClick={() => setPreviaAbierta(true)}>
                  <Icono nombre="smartphone" size={16} /> Ver cómo queda
                </button>
                {datos.publico && (
                  <button type="button" className={e.accion} onClick={copiarLink}>
                    <Icono nombre="copy" size={16} /> Copiar link
                  </button>
                )}
                <a className={e.accion} href={`/reservar/${datos.negocioId}`} target="_blank" rel="noreferrer">
                  <Icono nombre="arrowUpRight" size={16} /> Abrir
                </a>
              </div>
            </div>

            <div className={e.avance}>
              <div className={e.avanceTexto}>
                <span>
                  {listos === pendientes.length ? (
                    <strong>Tu página está completa.</strong>
                  ) : (
                    <>
                      <strong>{listos} de {pendientes.length}</strong> pasos listos
                    </>
                  )}
                </span>
                <span className={e.avanceModo}>
                  {rubro.modo === 'turnos' ? 'Tus clientes reservan solos' : rubro.modo === 'consulta' ? 'Te piden presupuesto por WhatsApp' : 'Te hacen pedidos por WhatsApp'}
                </span>
              </div>
              <div className={e.barraAvance} aria-hidden="true">
                <span style={{ width: `${(listos / pendientes.length) * 100}%` }} />
              </div>
              {listos < pendientes.length && (
                <ul className={e.falta} aria-label="Lo que falta">
                  {pendientes
                    .filter((p) => !p.ok)
                    .map((p) => (
                      <li key={p.texto}>
                        {p.href ? (
                          <Link className={e.faltaItem} href={p.href}>
                            <Icono nombre="plus" size={14} /> {p.texto}
                          </Link>
                        ) : (
                          <button type="button" className={e.faltaItem} onClick={() => irA(p.ir)}>
                            <Icono nombre="plus" size={14} /> {p.texto}
                          </button>
                        )}
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </section>

          <nav className={e.indice} aria-label="Partes de tu página">
            {secciones.map((x) => (
              <button
                key={x.id}
                type="button"
                className={e.indiceItem}
                aria-current={seccionActual === x.id ? 'true' : undefined}
                onClick={() => irA(x.id)}
              >
                {x.label}
              </button>
            ))}
          </nav>

          <Ancla id="fotos">
            <EditorFotos negocioId={datos.negocioId} fotos={datos.fotos} setFotos={setFotos} editable={editable} max={datos.plan?.maxFotos} />
          </Ancla>

          {!completa && (
            <div className={h.soloLectura} role="note">
              <Icono nombre="info" size={16} />
              <span>
                Tu plan Básico incluye una página simple: datos, horarios, {datos.plan.maxFotos} fotos y WhatsApp. Con el plan Pyme sumás colores,
                mosaico de fotos, sellos, preguntas frecuentes, avisos y datos de empresa. <a href="/plan">Ver planes</a>
              </span>
            </div>
          )}

          <fieldset className={h.campos} disabled={!editable}>
            {completa && (
              <Ancla id="apariencia">
                <EditorApariencia pagina={pagina} setPagina={setPagina} nombre={datos.nombre} categoria={rubro.categoria} colorMarca={datos.colorMarca} />
              </Ancla>
            )}
<Ancla id="presentacion">
        <section className={h.bloque} aria-labelledby="tp-presentacion">
          <h2 className={h.titulo} id="tp-presentacion">Presentación</h2>
          <p className={h.ayuda}>Dos o tres frases: qué hacés, qué te diferencia y para quién es.</p>
          <label className={styles.campo}>
            <span className={styles.etiqueta}>Sobre tu negocio</span>
            <textarea
              className={h.textarea}
              rows={4}
              maxLength={LARGO_DESCRIPCION}
              value={borrador.descripcion}
              onChange={(e) => setBorrador((b) => ({ ...b, descripcion: e.target.value }))}
              placeholder="Ej: Barbería de barrio desde 2015. Cortes clásicos y modernos, sin apuro y con buena música."
            />
            <span className={styles.cuenta}>{borrador.descripcion.length}/{LARGO_DESCRIPCION}</span>
          </label>
          <div className={styles.grilla}>
            <label className={styles.campo}>
              <span className={styles.etiqueta}>Zona o barrio</span>
              <input className={styles.input} value={borrador.zona} maxLength={60} onChange={(e) => setBorrador((b) => ({ ...b, zona: e.target.value }))} placeholder="Ej: Palermo" />
            </label>
            <label className={styles.campo}>
              <span className={styles.etiqueta}>Dirección</span>
              <input className={styles.input} value={pagina.direccion} maxLength={140} onChange={(e) => setPagina({ direccion: e.target.value })} placeholder="Ej: Av. Corrientes 1234" autoComplete="street-address" />
            </label>
          </div>
        </section>
</Ancla>

<Ancla id="contacto">
        <section className={h.bloque} aria-labelledby="tp-contacto">
          <h2 className={h.titulo} id="tp-contacto">Contacto</h2>
          <p className={h.ayuda}>
            {rubro.modo === 'turnos'
              ? 'Aparecen como botones en tu página. Lo que dejes vacío no se muestra.'
              : 'El WhatsApp es clave: ahí te llegan los pedidos y presupuestos, ya escritos.'}
          </p>
          <div className={styles.grilla}>
            <label className={styles.campo}>
              <span className={styles.etiqueta}>WhatsApp</span>
              <input className={styles.input} type="tel" inputMode="tel" value={pagina.whatsapp} onChange={(e) => setPagina({ whatsapp: e.target.value })} placeholder="Ej: 11 5555 1234" />
            </label>
            <label className={styles.campo}>
              <span className={styles.etiqueta}>Teléfono fijo</span>
              <input className={styles.input} type="tel" inputMode="tel" value={pagina.telefono} onChange={(e) => setPagina({ telefono: e.target.value })} placeholder="Ej: 011 4555 1234" />
            </label>
            <label className={styles.campo}>
              <span className={styles.etiqueta}>Email</span>
              <input className={styles.input} type="email" value={pagina.email} onChange={(e) => setPagina({ email: e.target.value })} placeholder="ventas@tunegocio.com.ar" autoCapitalize="none" />
            </label>
            <label className={styles.campo}>
              <span className={styles.etiqueta}>Instagram</span>
              <input className={styles.input} value={pagina.instagram} onChange={(e) => setPagina({ instagram: e.target.value })} placeholder="@tunegocio" autoCapitalize="none" />
            </label>
            <label className={styles.campo}>
              <span className={styles.etiqueta}>Sitio web</span>
              <input className={styles.input} value={pagina.web} onChange={(e) => setPagina({ web: e.target.value })} placeholder="tunegocio.com.ar" inputMode="url" autoCapitalize="none" />
            </label>
          </div>
        </section>
</Ancla>

        {completa && (
          <Ancla id="sellos">
            <EditorSellos elegidos={pagina.sellos} categoria={rubro.categoria} onChange={(sellos) => setPagina({ sellos })} />
          </Ancla>
        )}

<Ancla id="ficha">
        <section className={h.bloque} aria-labelledby="tp-ficha">
          <h2 className={h.titulo} id="tp-ficha">Lo que preguntan tus clientes</h2>
          <p className={h.ayuda}>Datos típicos de {rubro.label.toLowerCase()}. Lo que dejes vacío no se muestra.</p>
          <div className={styles.grilla}>
            {rubro.campos.map((c) => (
              <label key={c.key} className={`${styles.campo} ${c.largo ? styles.campoAncho : ''}`}>
                <span className={styles.etiqueta}>{c.label}</span>
                {c.largo ? (
                  <textarea className={h.textarea} rows={2} maxLength={300} value={pagina.perfil[c.key] || ''} onChange={(e) => setPerfil(c.key, e.target.value)} placeholder={`Ej: ${c.ejemplo}`} />
                ) : (
                  <input className={styles.input} maxLength={120} value={pagina.perfil[c.key] || ''} onChange={(e) => setPerfil(c.key, e.target.value)} placeholder={`Ej: ${c.ejemplo}`} />
                )}
              </label>
            ))}
          </div>
        </section>
</Ancla>

        {completa && (
          <Ancla id="preguntas">
            <EditorPreguntas preguntas={pagina.preguntas} modo={rubro.modo} onChange={(preguntas) => setPagina({ preguntas })} />
          </Ancla>
        )}

        {completa && (
          <Ancla id="aviso">
            <EditorEmpresa
              aviso={pagina.aviso}
              empresa={pagina.empresa}
              esEmpresa={esEmpresa}
              onAviso={(aviso) => setPagina({ aviso })}
              onEmpresa={(empresa) => setPagina({ empresa })}
            />
          </Ancla>
        )}

        <Ancla id="oferta">
        {conCatalogo ? (
          <section className={h.bloque} aria-labelledby="tp-productos">
            <div className={h.fila}>
              <div className={h.filaTexto}>
                <h2 className={h.titulo} id="tp-productos">Productos en tu página</h2>
                <p className={`${h.ayuda} ${styles.enlaces}`}>
                  {rubro.modo === 'mayorista' ? 'Se muestra el precio mayorista cuando lo cargaste; si no, el de lista.' : 'Destildá lo que no quieras vender por la página.'}{' '}
                  Los productos se cargan en <a href="/productos">Productos</a>.
                </p>
              </div>
              <span className={styles.contador}>{visiblesP} visibles</span>
            </div>
            {datos.productos.length === 0 ? (
              <p className={styles.vacioLista}>Todavía no cargaste productos. <a href="/productos">Cargar el primero</a>.</p>
            ) : (
              <ul className={styles.lista}>
                {datos.productos.map((p) => (
                  <li key={p.id}>
                    <label className={styles.item}>
                      <input type="checkbox" checked={!pagina.productosOcultos.includes(p.id)} onChange={() => alternar('productosOcultos', p.id)} />
                      <span className={styles.itemNombre}>{p.nombre}</span>
                      {p.stock <= 0 && <span className={styles.sinStock}>Sin stock</span>}
                      <span className={styles.itemPrecio}>
                        {pesos(rubro.modo === 'mayorista' && p.precioMayorista > 0 ? p.precioMayorista : p.precio)}
                        {p.unidad && p.unidad !== 'unidad' ? ` / ${p.unidad}` : ''}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <section className={h.bloque} aria-labelledby="tp-servicios">
            <div className={h.fila}>
              <div className={h.filaTexto}>
                <h2 className={h.titulo} id="tp-servicios">Servicios en tu página</h2>
                <p className={`${h.ayuda} ${styles.enlaces}`}>Destildá lo que no se reserve por internet. Para editarlos en detalle, andá a <a href="/servicios">Servicios</a>.</p>
              </div>
              <span className={styles.contador}>{visiblesS} visibles</span>
            </div>
            {datos.servicios.length > 0 && (
              <ul className={styles.lista}>
                {datos.servicios.map((s) => (
                  <li key={s.id}>
                    <label className={styles.item}>
                      <input type="checkbox" checked={!pagina.serviciosOcultos.includes(s.id)} onChange={() => alternar('serviciosOcultos', s.id)} />
                      <span className={styles.itemNombre}>
                        {s.nombre}
                        {s.descripcion && <span className={styles.itemDesc}>{s.descripcion}</span>}
                      </span>
                      <span className={styles.itemPrecio}>
                        {pesos(s.precio)}
                        {rubro.modo === 'turnos' && <span className={styles.itemDesc}>{s.duracion} min</span>}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        </Ancla>
          </fieldset>

          {editable && !conCatalogo && (
            <AgregarServicio
          conDuracion={rubro.modo === 'turnos'}
          onAgregado={(s) => setDatos((x) => ({ ...x, servicios: [...x.servicios, s].sort((a, b) => a.nombre.localeCompare(b.nombre)) }))}
        />
      )}

      {sucio && editable && (
        <div className={h.barra} role="region" aria-label="Cambios sin guardar">
          <span className={h.barraTexto}>Tenés cambios sin guardar</span>
          <div className={h.barraAcciones}>
            <Button type="button" size="sm" variant="ghost" onClick={() => setBorrador(borradorDe(datos))} disabled={guardando}>
              Descartar
            </Button>
            <Button type="button" size="sm" onClick={guardar} disabled={guardando}>
              {guardando ? 'Guardando...' : 'Guardar cambios'}
            </Button>
          </div>
        </div>
      )}
        </div>

        <aside className={e.lado} data-abierto={previaAbierta} aria-label="Vista previa">
          <VistaPrevia negocioId={datos.negocioId} borrador={paraPrevia} onCerrar={previaAbierta ? () => setPreviaAbierta(false) : null} />
        </aside>
      </div>
    </div>
  );
}
