'use client';

// Demo interactiva de reserva para la landing: simulación completa del portal
// de clientes (servicio → profesional → día y hora → confirmación) con datos
// ficticios locales. No llama a /api ni crea turnos reales. El CTA final
// lleva a la demo completa del panel (/login?demo=1).

import { useState } from 'react';
import Link from 'next/link';
import Icono from '@/components/ui/Icono';
import { formatearMonto } from '@/lib/formato';
import styles from './DemoReserva.module.css';

const SERVICIOS = [
  { id: 'corte', nombre: 'Corte', minutos: 30, precio: 8000 },
  { id: 'corte-barba', nombre: 'Corte y barba', minutos: 45, precio: 12000 },
  { id: 'barba', nombre: 'Barba', minutos: 20, precio: 5000 },
];

const PROFESIONALES = [
  { id: 'lucas', nombre: 'Lucas' },
  { id: 'martin', nombre: 'Martín' },
];

const HORARIOS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '16:00', '16:30', '17:00', '17:30'];

function proximosDias(cantidad = 4) {
  const etiquetas = [];
  const hoy = new Date();
  let i = 0;
  while (etiquetas.length < cantidad && i < 10) {
    const fecha = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + i);
    // El local no abre domingo: la demo lo saltea.
    if (fecha.getDay() !== 0) {
      const nombre = fecha.toLocaleDateString('es-AR', { weekday: 'long' });
      const capital = nombre.charAt(0).toUpperCase() + nombre.slice(1);
      etiquetas.push({
        id: etiquetas.length,
        titulo: i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : capital,
        detalle: fecha.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }),
      });
    }
    i += 1;
  }
  return etiquetas;
}

const DIAS = proximosDias();

// Ocupación determinística: algunos horarios se ven taken sin importar cuántas
// veces se reinicie la demo (siempre los mismos para la misma combinación).
function ocupado(diaId, profesionalId, indice) {
  const prof = PROFESIONALES.findIndex((p) => p.id === profesionalId);
  return (diaId * 3 + prof * 5 + indice) % 7 === 0;
}

export default function DemoReserva() {
  const [servicio, setServicio] = useState(null);
  const [profesional, setProfesional] = useState(null);
  const [dia, setDia] = useState(null);
  const [hora, setHora] = useState(null);
  const [nombre, setNombre] = useState('');
  const [confirmado, setConfirmado] = useState(false);

  const elegido = SERVICIOS.find((s) => s.id === servicio);
  const profElegido = PROFESIONALES.find((p) => p.id === profesional);
  const diaElegido = DIAS.find((d) => d.id === dia);

  const paso2Listo = Boolean(servicio);
  const paso3Listo = paso2Listo && Boolean(profesional);
  // Ojo: el día "Hoy" tiene id 0 — no usar Boolean(día).
  const paso4Listo = paso3Listo && dia !== null && Boolean(hora);

  function reiniciar() {
    setServicio(null);
    setProfesional(null);
    setDia(null);
    setHora(null);
    setNombre('');
    setConfirmado(false);
  }

  if (confirmado) {
    return (
      <div className={styles.demo} aria-live="polite">
        <div className={styles.okBlock}>
          <span className={styles.okIcono} aria-hidden="true">
            <Icono nombre="check" size={22} />
          </span>
          <div>
            <p className={styles.okTitulo}>
              Turno reservado{nombre.trim() ? ` a nombre de ${nombre.trim()}` : ''}
            </p>
            <p className={styles.okTexto}>
              {elegido.nombre} con {profElegido.nombre}, {diaElegido.titulo.toLowerCase()} a las{' '}
              {hora}. Es una demostración: no se creó ningún turno ni se envió ningún mensaje.
            </p>
          </div>
        </div>
        <div className={styles.okAcciones}>
          <Link href="/login?demo=1" className={styles.ctaPrincipal}>
            Probá la demo completa <Icono nombre="arrowRight" size={16} />
          </Link>
          <button type="button" className={styles.ctaTexto} onClick={reiniciar}>
            <Icono nombre="refresh" size={15} /> Empezar de nuevo
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.demo}>
      <div className={styles.demoHead}>
        <p className={styles.demoEyebrow}>Probalo acá mismo</p>
        <p className={styles.demoMicro}>Sin registrarte. No se crea ningún turno real.</p>
      </div>

      <ol className={styles.pasos}>
        <li className={styles.paso}>
          <span className={styles.pasoNum} aria-hidden="true">1</span>
          <div className={styles.pasoCuerpo}>
            <h3 className={styles.pasoTitulo}>Elegí el servicio</h3>
            <div className={styles.opciones} role="group" aria-label="Servicios">
              {SERVICIOS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={servicio === s.id}
                  onClick={() => {
                    setServicio(s.id);
                    setHora(null);
                  }}
                  className={`${styles.opcion} ${servicio === s.id ? styles.opcionActiva : ''}`}
                >
                  <span className={styles.opcionNombre}>{s.nombre}</span>
                  <span className={styles.opcionMeta}>
                    {s.minutos} min · {formatearMonto(s.precio)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </li>

        <li className={`${styles.paso} ${!paso2Listo ? styles.pasoInactivo : ''}`}>
          <span className={styles.pasoNum} aria-hidden="true">2</span>
          <div className={styles.pasoCuerpo}>
            <h3 className={styles.pasoTitulo}>¿Con quién?</h3>
            <div className={styles.opciones} role="group" aria-label="Profesionales">
              {PROFESIONALES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={!paso2Listo}
                  aria-pressed={profesional === p.id}
                  onClick={() => {
                    setProfesional(p.id);
                    setHora(null);
                  }}
                  className={`${styles.opcion} ${profesional === p.id ? styles.opcionActiva : ''}`}
                >
                  <span className={styles.opcionNombre}>{p.nombre}</span>
                  <span className={styles.opcionMeta}>Disponible</span>
                </button>
              ))}
            </div>
          </div>
        </li>

        <li className={`${styles.paso} ${!paso3Listo ? styles.pasoInactivo : ''}`}>
          <span className={styles.pasoNum} aria-hidden="true">3</span>
          <div className={styles.pasoCuerpo}>
            <h3 className={styles.pasoTitulo}>Día y hora</h3>
            <div className={styles.dias} role="group" aria-label="Días">
              {DIAS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  disabled={!paso3Listo}
                  aria-pressed={dia === d.id}
                  onClick={() => {
                    setDia(d.id);
                    setHora(null);
                  }}
                  className={`${styles.dia} ${dia === d.id ? styles.diaActivo : ''}`}
                >
                  <span className={styles.diaTitulo}>{d.titulo}</span>
                  <span className={styles.diaDetalle}>{d.detalle}</span>
                </button>
              ))}
            </div>
            <div className={styles.horarios} role="group" aria-label="Horarios disponibles">
              {HORARIOS.map((h, i) => {
                const estaOcupado = profesional ? ocupado(dia, profesional, i) : false;
                return (
                  <button
                    key={h}
                    type="button"
                    disabled={!paso3Listo || estaOcupado}
                    aria-pressed={hora === h}
                    title={estaOcupado ? 'Ocupado' : 'Disponible'}
                    onClick={() => setHora(h)}
                    className={[
                      styles.horario,
                      hora === h ? styles.horarioActivo : '',
                      estaOcupado ? styles.horarioOcupado : '',
                      !paso3Listo ? styles.horarioBloqueado : '',
                    ].join(' ')}
                  >
                    {h}
                  </button>
                );
              })}
            </div>
            {paso3Listo && (
              <p className={styles.horarioNota}>Los horarios tachados ya están ocupados.</p>
            )}
          </div>
        </li>

        <li className={`${styles.paso} ${!paso4Listo ? styles.pasoInactivo : ''}`}>
          <span className={styles.pasoNum} aria-hidden="true">4</span>
          <div className={styles.pasoCuerpo}>
            <h3 className={styles.pasoTitulo}>Confirmación</h3>
            {paso4Listo ? (
              <div className={styles.confirmacion}>
                <p className={styles.resumen}>
                  {elegido.nombre} con {profElegido.nombre}, {diaElegido.titulo.toLowerCase()} a las{' '}
                  <strong>{hora}</strong>. {elegido.minutos} minutos, {formatearMonto(elegido.precio)}{' '}
                  en el local.
                </p>
                <label className={styles.label} htmlFor="demo-nombre">
                  Tu nombre (opcional)
                </label>
                <input
                  id="demo-nombre"
                  className={styles.input}
                  type="text"
                  value={nombre}
                  maxLength={40}
                  placeholder="Ana"
                  onChange={(e) => setNombre(e.target.value)}
                />
                <button type="button" className={styles.confirmar} onClick={() => setConfirmado(true)}>
                  Confirmar reserva
                </button>
              </div>
            ) : (
              <p className={styles.pasoEspera}>Completá los pasos anteriores.</p>
            )}
          </div>
        </li>
      </ol>
    </div>
  );
}
