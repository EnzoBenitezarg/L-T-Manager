'use client';

// "Nuevo turno": un solo panel para todo el negocio, se abre con abrirTurno().
// Propone lo de la última vez y muestra solo las horas en las que entra.

import { useEffect, useMemo, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import Button from '@/components/ui/Button';
import ComboBox from '@/components/ui/ComboBox';
import Icono from '@/components/ui/Icono';
import Input from '@/components/ui/Input';
import Skeleton from '@/components/ui/Skeleton';
import { toast } from '@/lib/toast';
import { avisarTurnoHecho, escucharAbrirTurno } from '@/lib/accionesRapidas';
import { toDateString } from '@/lib/fecha';
import { formatearMonto } from '@/lib/formato';
import panel from '../cobro/CobroRapido.module.css';
import styles from './NuevoTurno.module.css';

const SERVICIOS_A_LA_VISTA = 5;
const HORAS_A_LA_VISTA = 11;

async function pedir(url, opciones) {
  const res = await fetch(url, opciones);
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || 'No se pudo conectar. Probá de nuevo.');
  return data;
}

const enviar = (url, datos) => pedir(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(datos),
});

function proximosDias() {
  return [0, 1, 2].map((n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    const label = n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : d.toLocaleDateString('es-AR', { weekday: 'long' });
    return { fecha: toDateString(d), label: label[0].toUpperCase() + label.slice(1) };
  });
}

function Opciones({ titulo, children }) {
  return (
    <fieldset className={styles.grupo}>
      <legend>{titulo}</legend>
      <div className={styles.opciones}>{children}</div>
    </fieldset>
  );
}

function Opcion({ activa, ...resto }) {
  return <button type="button" aria-pressed={activa} className={styles.opcion} {...resto} />;
}

function ElegirCliente({ clientes, onElegir }) {
  const [nuevo, setNuevo] = useState(false);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [creando, setCreando] = useState(false);

  async function crear() {
    setCreando(true);
    try {
      onElegir(await enviar('/api/clientes', { nombre: nombre.trim(), telefono: telefono.trim() || null }));
    } catch (error) {
      toast.error(error.message);
      setCreando(false);
    }
  }

  if (!nuevo) {
    return (
      <div>
        <ComboBox
          label="Cliente"
          options={clientes}
          secondary="telefono"
          placeholder="Elegir cliente"
          searchPlaceholder="Nombre o teléfono"
          onSelect={(id) => {
            const c = clientes.find((x) => x.id === id);
            if (c) onElegir(c);
          }}
        />
        <button type="button" className={panel.textoBtn} onClick={() => setNuevo(true)}>Es un cliente nuevo</button>
      </div>
    );
  }
  return (
    <div className={styles.nuevoCliente}>
      <Input label="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} autoFocus />
      <Input label="Teléfono (opcional)" type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
      <div className={styles.opciones}>
        <Button type="button" size="sm" onClick={crear} disabled={!nombre.trim() || creando}>{creando ? 'Guardando...' : 'Guardar cliente'}</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setNuevo(false)}>Volver</Button>
      </div>
    </div>
  );
}

function Formulario({ inicial, ocupado, setOcupado, onGuardado }) {
  const dias = useMemo(() => proximosDias(), []);
  const [datos, setDatos] = useState(null);
  const [fallo, setFallo] = useState('');
  const [cliente, setCliente] = useState(inicial.cliente || null);
  const [ultimo, setUltimo] = useState(null);
  const [servicioId, setServicioId] = useState(inicial.servicioId || null);
  const [todosServicios, setTodosServicios] = useState(false);
  const [fecha, setFecha] = useState(inicial.fecha || dias[0].fecha);
  const [otroDia, setOtroDia] = useState(() => !!inicial.fecha && !dias.some((d) => d.fecha === inicial.fecha));
  const [hora, setHora] = useState(inicial.hora || '');
  const [otraHora, setOtraHora] = useState(false);
  const [todasHoras, setTodasHoras] = useState(false);
  const [respuesta, setRespuesta] = useState(null);
  const [mas, setMas] = useState(false);
  const [duracion, setDuracion] = useState('');
  const [profesionalId, setProfesionalId] = useState('');
  const [repetir, setRepetir] = useState(''); // '' | semanas entre turnos
  const [cantidad, setCantidad] = useState('4');

  useEffect(() => {
    let vivo = true;
    Promise.all([pedir('/api/clientes'), pedir('/api/servicios'), pedir('/api/miembros').catch(() => [])])
      .then(([clientes, servicios, miembros]) => vivo && setDatos({
        clientes,
        servicios: servicios.filter((s) => s.activo !== false),
        profesionales: miembros.filter((m) => m.activo),
      }))
      .catch((error) => vivo && setFallo(error.message));
    return () => { vivo = false; };
  }, []);

  const clienteId = cliente?.id;
  useEffect(() => {
    if (!clienteId) return;
    let vivo = true;
    pedir(`/api/turnos/ultimo?clienteId=${clienteId}`)
      .then((t) => {
        if (!vivo) return;
        setUltimo(t);
        if (t) setServicioId((s) => s || t.servicioId);
      })
      .catch(() => {}); // sin sugerencia: se elige a mano
    return () => { vivo = false; };
  }, [clienteId]);

  const servicio = datos?.servicios.find((s) => s.id === servicioId);
  const minutos = Number(duracion) || servicio?.duracion || 0;
  const consulta = minutos && fecha
    ? new URLSearchParams({ fecha, duracion: minutos, ...(profesionalId && { profesionalId }) }).toString()
    : '';

  useEffect(() => {
    if (!consulta) return;
    let vivo = true;
    // La pausa evita pedir horarios por cada tecla al escribir la duración.
    const espera = setTimeout(() => {
      pedir(`/api/turnos/libres?${consulta}`)
        .then((d) => vivo && setRespuesta({ ...d, consulta }))
        .catch(() => vivo && setRespuesta({ libres: [], estado: 'ERROR', consulta }));
    }, 150);
    return () => { vivo = false; clearTimeout(espera); };
  }, [consulta]);

  if (fallo) return <p className={`${panel.cuerpo} ${panel.vacio}`}>{fallo}</p>;
  if (!datos) {
    return (
      <div className={panel.cuerpo} aria-hidden="true">
        {[0, 1, 2].map((i) => <Skeleton key={i} height="48px" />)}
      </div>
    );
  }

  const libres = respuesta?.consulta === consulta ? respuesta : null;
  const horas = libres?.libres || [];
  // La hora que venía de un hueco vale solo si el servicio entra ahí.
  const horaOk = otraHora || horas.includes(hora) ? hora : '';
  const horasAlaVista = todasHoras || horas.length <= HORAS_A_LA_VISTA + 1
    ? horas
    : horas.filter((h, i) => i < HORAS_A_LA_VISTA || h === horaOk);

  const ultimoServicio = datos.servicios.find((s) => s.id === ultimo?.servicioId);
  const ultimoProfesional = datos.profesionales.find((p) => p.id === ultimo?.profesionalId);
  const ordenados = ultimoServicio ? [ultimoServicio, ...datos.servicios.filter((s) => s !== ultimoServicio)] : datos.servicios;
  const alaVista = todosServicios || ordenados.length <= SERVICIOS_A_LA_VISTA + 1
    ? ordenados
    : ordenados.filter((s, i) => i < SERVICIOS_A_LA_VISTA || s === servicio);

  async function guardar(e) {
    e.preventDefault();
    setOcupado(true);
    try {
      const r = await enviar('/api/turnos', {
        clienteId: cliente.id,
        servicioId: servicio.id,
        fecha: `${fecha}T${horaOk}`,
        duracionOverride: Number(duracion) || null,
        profesionalId: profesionalId || null,
        repetir: repetir ? { cadaSemanas: repetir, cantidad } : null,
      });
      const cuando = new Date(`${fecha}T12:00:00`).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
      toast.success(r.count ? `Guardaste ${r.count} turnos para ${cliente.nombre}` : `Turno de ${cliente.nombre} guardado: ${cuando} a las ${horaOk}`);
      avisarTurnoHecho({ fecha });
      onGuardado();
    } catch (error) {
      toast.error(error.message, { duration: 6000 });
    } finally {
      setOcupado(false);
    }
  }

  const sinLugar = { CERRADO: 'Ese día está cerrado.', FUERA: 'Ese día ya pasó.', ERROR: 'No se pudieron ver los horarios.' };

  return (
    <form className={panel.cobrar} onSubmit={guardar}>
      <div className={panel.cuerpo}>
        {cliente ? (
          <div className={styles.cliente}>
            <span>
              <strong>{cliente.nombre}</strong>
              {ultimoServicio && <span>La última vez: {ultimoServicio.nombre}{ultimoProfesional && ` con ${ultimoProfesional.nombre}`}</span>}
            </span>
            <button type="button" className={panel.textoBtn} onClick={() => { setCliente(null); setUltimo(null); }}>Cambiar</button>
          </div>
        ) : (
          <ElegirCliente clientes={datos.clientes} onElegir={setCliente} />
        )}

        {datos.servicios.length === 0 ? (
          <p className={panel.vacio}>Todavía no cargaste servicios. Sumá uno en Negocio, Servicios.</p>
        ) : (
          <Opciones titulo="Servicio">
            {alaVista.map((s) => (
              <Opcion key={s.id} activa={s.id === servicioId} onClick={() => setServicioId(s.id)}>{s.nombre}</Opcion>
            ))}
            {alaVista.length < ordenados.length && <Opcion activa={false} onClick={() => setTodosServicios(true)}>Otro...</Opcion>}
          </Opciones>
        )}

        <Opciones titulo="Cuándo">
          {dias.map((d) => (
            <Opcion key={d.fecha} activa={!otroDia && fecha === d.fecha} onClick={() => { setOtroDia(false); setFecha(d.fecha); }}>{d.label}</Opcion>
          ))}
          <Opcion activa={otroDia} onClick={() => setOtroDia(true)}>Otro día</Opcion>
          {otroDia && <input type="date" className={styles.fecha} aria-label="Día del turno" value={fecha} onChange={(e) => setFecha(e.target.value)} />}
        </Opciones>

        {consulta && (
          <Opciones titulo="Horarios libres">
            {!libres ? (
              [0, 1, 2, 3].map((i) => <Skeleton key={i} width="68px" height="44px" />)
            ) : (
              <>
                {horas.length === 0 && <p className={styles.sinLugar}>{sinLugar[libres.estado] || 'No queda lugar ese día.'}</p>}
                {horasAlaVista.map((h) => (
                  <Opcion key={h} activa={!otraHora && h === horaOk} onClick={() => { setOtraHora(false); setHora(h); }}>{h}</Opcion>
                ))}
                {horasAlaVista.length < horas.length && <Opcion activa={false} onClick={() => setTodasHoras(true)}>Más tarde...</Opcion>}
                <Opcion activa={otraHora} onClick={() => setOtraHora(true)}>Otra hora</Opcion>
                {otraHora && <input type="time" className={styles.fecha} aria-label="Hora del turno" value={hora} onChange={(e) => setHora(e.target.value)} autoFocus />}
              </>
            )}
          </Opciones>
        )}

        <div className={panel.plegable}>
          <button type="button" className={panel.plegableBoton} aria-expanded={mas} onClick={() => setMas((v) => !v)}>
            <span>
              <strong>Más opciones</strong>
              <span className={styles.ayuda}>Duración{datos.profesionales.length > 0 && ', profesional'} y repetir</span>
            </span>
            <Icono nombre={mas ? 'chevronUp' : 'chevronDown'} size={18} />
          </button>
          {mas && (
            <div className={panel.plegableCuerpo}>
              <Input label="Duración en minutos" type="number" min="5" step="5" value={duracion} placeholder={servicio ? String(servicio.duracion) : ''} onChange={(e) => setDuracion(e.target.value)} />
              {datos.profesionales.length > 0 && (
                <label className={styles.campo}>
                  Profesional
                  <select value={profesionalId} onChange={(e) => setProfesionalId(e.target.value)}>
                    <option value="">Sin asignar</option>
                    {datos.profesionales.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </select>
                </label>
              )}
              <label className={styles.campo}>
                Repetir
                <select value={repetir} onChange={(e) => setRepetir(e.target.value)}>
                  <option value="">No se repite</option>
                  <option value="1">Todas las semanas</option>
                  <option value="2">Cada 2 semanas</option>
                </select>
              </label>
              {repetir && (
                <label className={styles.campo}>
                  Cuántas veces
                  <select value={cantidad} onChange={(e) => setCantidad(e.target.value)}>
                    {[2, 3, 4, 6, 8, 10, 12].map((n) => <option key={n} value={n}>{n} turnos</option>)}
                    <option value="0">Sin límite (se cargan 26)</option>
                  </select>
                </label>
              )}
            </div>
          )}
        </div>
      </div>

      <div className={panel.pie}>
        {servicio && <p className={panel.pieNota}>{servicio.nombre}: {minutos} min, {formatearMonto(servicio.precio)}</p>}
        <div className={panel.pieBotones}>
          <Button type="submit" size="lg" className={panel.cobrarBtn} disabled={!cliente || !servicio || !horaOk || ocupado}>
            {ocupado ? 'Guardando...' : 'Guardar turno'}
          </Button>
        </div>
      </div>
    </form>
  );
}

export default function NuevoTurno() {
  const [abierto, setAbierto] = useState(false);
  const [inicial, setInicial] = useState({ vuelta: 0 });
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => escucharAbrirTurno((opciones) => {
    setInicial((i) => ({ ...opciones, vuelta: i.vuelta + 1 }));
    setAbierto(true);
  }), []);

  return (
    <Dialog.Root open={abierto} onOpenChange={(v) => !ocupado && setAbierto(v)}>
      <Dialog.Portal>
        <Dialog.Backdrop className={panel.fondo} />
        <Dialog.Popup className={panel.panel} aria-describedby={undefined}>
          <header className={panel.cabecera}>
            <div className={panel.cabeceraTexto}><Dialog.Title className={panel.titulo}>Nuevo turno</Dialog.Title></div>
            <Dialog.Close className={panel.iconoBtn} aria-label="Cerrar" disabled={ocupado}><Icono nombre="x" size={20} /></Dialog.Close>
          </header>
          <Formulario key={inicial.vuelta} inicial={inicial} ocupado={ocupado} setOcupado={setOcupado} onGuardado={() => setAbierto(false)} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
