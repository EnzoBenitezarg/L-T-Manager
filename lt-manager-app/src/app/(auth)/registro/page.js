'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import AuthShell from '@/components/auth/AuthShell';
import { BotonGoogle, CampoClave, useGoogleHabilitado, destinoSegunTipo } from '@/components/auth/piezas';
import SelectorRubro from '@/components/negocio/SelectorRubro';
import Icono from '@/components/ui/Icono';
import { DIAS_TRIAL } from '@/lib/planes';
import { RUBROS_PARA_ALTA } from '@/lib/rubros';
import {
  CLAVE_TIPO_GOOGLE,
  pasosPara,
  pasoInicial,
  pasoSiguiente,
  pasoAnterior,
  esUltimoPaso,
  progreso,
  filtrarRubros,
} from '@/lib/registroPasos';
import s from '@/components/auth/cuenta.module.css';

const OPCIONES = {
  NEGOCIO: {
    icono: 'store',
    titulo: 'Tengo un negocio',
    texto: 'Manejo turnos, caja, clientes y stock.',
    corto: 'Dueño de un negocio',
  },
  EMPLEADO: {
    icono: 'scissors',
    titulo: 'Trabajo en un negocio',
    texto: 'El dueño me suma a su equipo.',
    corto: 'Trabajador de un negocio',
  },
  CLIENTE: {
    icono: 'calendar',
    titulo: 'Quiero reservar turnos',
    texto: 'Reservo y veo mis turnos en un solo lugar.',
    corto: 'Cliente',
  },
};

const TITULOS = {
  tipo: ['Creá tu cuenta', '¿Cómo vas a usar B&T Manager?'],
  aviso: ['¿El dueño ya te sumó?', 'Cuando el dueño te agrega a su equipo, tu cuenta ya queda creada.'],
  cuenta: ['Tus datos', 'Con esto vas a entrar a tu cuenta.'],
  negocio: ['Tu negocio', 'Con el rubro, la app te muestra solo lo que usás. Lo podés cambiar después.'],
  confirmar: ['Último paso', 'Ya entraste con Google. Solo falta que aceptes los términos.'],
};

function RegistroForm() {
  const router = useRouter();
  const params = useSearchParams();
  const esGoogle = params.get('google') === '1';
  const google = useGoogleHabilitado();

  const inicio = useMemo(() => pasoInicial({ tipoLink: params.get('tipo') }), [params]);
  const [tipo, setTipo] = useState(inicio.tipo);
  const [paso, setPaso] = useState(inicio.paso);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [negocioNombre, setNegocioNombre] = useState('');
  const [rubro, setRubro] = useState('BARBERIA');
  const [busqueda, setBusqueda] = useState('');
  const [terminos, setTerminos] = useState(false);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  // Al volver de Google se retoma lo que eligió antes de irse.
  useEffect(() => {
    if (!esGoogle) return;
    let guardado = null;
    try {
      guardado = sessionStorage.getItem(CLAVE_TIPO_GOOGLE);
    } catch {
      /* sin almacenamiento: pregunta de nuevo */
    }
    const desdeGoogle = pasoInicial({ tipoLink: params.get('tipo'), tipoGuardado: guardado, google: true });
    setTipo(desdeGoogle.tipo);
    setPaso(desdeGoogle.paso);
  }, [esGoogle, params]);

  const pasos = pasosPara(tipo, { google: esGoogle });
  const ultimo = esUltimoPaso(pasos, paso);
  const { numero, total } = progreso(pasos, paso);
  const [titulo, bajada] = TITULOS[paso];
  const encontrados = filtrarRubros(RUBROS_PARA_ALTA, busqueda);

  function elegir(nuevo) {
    setTipo(nuevo);
    setError('');
    setPaso(pasosPara(nuevo, { google: esGoogle })[1]);
  }

  function volver() {
    setError('');
    const anterior = pasoAnterior(pasos, paso);
    if (anterior) setPaso(anterior);
  }

  function recordarTipo() {
    try {
      sessionStorage.setItem(CLAVE_TIPO_GOOGLE, tipo);
    } catch {
      /* sin almacenamiento: al volver se pregunta otra vez */
    }
  }

  async function enviar(e) {
    e.preventDefault();
    if (!ultimo) {
      setPaso(pasoSiguiente(pasos, paso));
      return;
    }
    setError('');
    setCargando(true);
    try {
      const res = await fetch(esGoogle ? '/api/auth/google/completar' : '/api/auth/registro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo,
          nombre,
          email,
          password,
          negocioNombre: negocioNombre.trim() || undefined,
          rubro,
          aceptoTerminos: terminos,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No pudimos crear la cuenta.');
      try {
        sessionStorage.removeItem(CLAVE_TIPO_GOOGLE);
      } catch {
        /* nada que limpiar */
      }
      router.push(destinoSegunTipo(tipo, data.planConfirmado));
      router.refresh();
    } catch (e) {
      setError(e.message === 'Failed to fetch' ? 'Sin conexión. Revisá internet y probá de nuevo.' : e.message);
      setCargando(false);
    }
  }

  const botonFinal =
    tipo === 'NEGOCIO' ? `Crear cuenta y probar ${DIAS_TRIAL} días gratis` : 'Crear mi cuenta';

  return (
    <AuthShell ancho={paso === 'negocio' ? 'ancho' : 'normal'}>
      {paso !== 'tipo' && (
        <>
          <div className={s.navPasos}>
            <button type="button" className={s.atras} onClick={volver}>
              <Icono nombre="arrowLeft" size={20} /> Atrás
            </button>
            {total > 2 && (
              <span className={s.numeroPaso}>
                Paso {numero - 1} de {total - 1}
              </span>
            )}
          </div>
          {total > 2 && (
            <div className={s.barraPasos} aria-hidden="true">
              {pasos.slice(1).map((p, i) => (
                <span key={p} className={i < numero - 1 ? s.hecho : ''} />
              ))}
            </div>
          )}
        </>
      )}

      <h1 className={s.titulo}>{titulo}</h1>
      <p className={s.bajada}>{bajada}</p>

      {paso === 'tipo' && (
        <>
          <fieldset className={s.opciones}>
            <legend className={s.oculto}>Tipo de cuenta</legend>
            {Object.entries(OPCIONES).map(([clave, o]) => (
              <button key={clave} type="button" className={s.opcion} onClick={() => elegir(clave)}>
                <span className={s.opcionIcono} aria-hidden="true">
                  <Icono nombre={o.icono} size={24} />
                </span>
                <span>
                  <span className={s.opcionTitulo}>{o.titulo}</span>
                  <span className={s.opcionTexto}>{o.texto}</span>
                </span>
                <Icono nombre="chevronRight" size={20} />
              </button>
            ))}
          </fieldset>
          <p className={s.pieForm}>
            ¿Ya tenés cuenta?{' '}
            <Link href="/login" className={s.enlace}>
              Ingresá
            </Link>
          </p>
        </>
      )}

      {paso === 'aviso' && (
        <div className={s.caja}>
          <div className={s.form}>
            <p className={s.aviso}>
              <strong>Si ya te sumó, no te registres de nuevo.</strong>
              Entrá con el email y la contraseña que te dio el dueño.
            </p>
            <Link href="/login" className={s.boton}>
              Ya me sumó: ingresar
            </Link>
            <button type="button" className={`${s.boton} ${s.botonBorde}`} onClick={() => setPaso(pasoSiguiente(pasos, paso))}>
              Todavía no: crear mi cuenta
            </button>
            <p className={s.ayuda}>
              Creá la cuenta con tu email y pasáselo al dueño. Cuando te sume, vas a ver su negocio al
              entrar.
            </p>
          </div>
        </div>
      )}

      {(paso === 'cuenta' || paso === 'negocio' || paso === 'confirmar') && (
        <div className={s.caja}>
          <p className={s.elegido}>
            <span>
              <Icono nombre={OPCIONES[tipo].icono} size={20} />
              {OPCIONES[tipo].corto}
            </span>
            <button type="button" className={`${s.enlace} ${s.enlaceChico}`} onClick={() => setPaso('tipo')}>
              Cambiar
            </button>
          </p>

          {paso === 'cuenta' && google && (
            <>
              <BotonGoogle texto="Seguir con Google" onAntes={recordarTipo} />
              <p className={s.separador}>o con tu email</p>
            </>
          )}

          <form onSubmit={enviar} className={s.form}>
            {paso === 'cuenta' && (
              <>
                <div className={s.campo}>
                  <label className={s.etiqueta} htmlFor="nombre">
                    Tu nombre
                  </label>
                  <input
                    id="nombre"
                    className={s.input}
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    autoComplete="name"
                    maxLength={80}
                    required
                  />
                </div>
                <div className={s.campo}>
                  <label className={s.etiqueta} htmlFor="email">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    className={s.input}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu@email.com"
                    autoComplete="email"
                    required
                  />
                </div>
                <CampoClave
                  id="password"
                  valor={password}
                  onCambio={setPassword}
                  nueva
                  ayuda="Mínimo 8 caracteres. Evitá las fáciles, como 12345678."
                />
              </>
            )}

            {paso === 'negocio' && (
              <>
                <div className={s.campo}>
                  <label className={s.etiqueta} htmlFor="negocioNombre">
                    Nombre del negocio
                  </label>
                  <input
                    id="negocioNombre"
                    className={s.input}
                    value={negocioNombre}
                    onChange={(e) => setNegocioNombre(e.target.value)}
                    placeholder="Ej: Barbería de Juan"
                    maxLength={80}
                    required
                  />
                </div>
                <div className={s.campo}>
                  <span className={s.etiqueta} id="rubro-etiqueta">
                    Rubro
                  </span>
                  <div className={s.buscar}>
                    <Icono nombre="search" size={18} />
                    <input
                      type="search"
                      className={s.input}
                      value={busqueda}
                      onChange={(e) => setBusqueda(e.target.value)}
                      placeholder="Buscá tu rubro: peluquería, almacén, taller…"
                      aria-label="Buscar rubro"
                    />
                  </div>
                  {busqueda.trim() ? (
                    encontrados.length ? (
                      <SelectorRubro value={rubro} onChange={setRubro} soloRubros={encontrados} paraAlta />
                    ) : (
                      <p className={s.sinResultados}>
                        No encontramos ese rubro. Elegí el más parecido o escribinos y lo sumamos.
                      </p>
                    )
                  ) : (
                    <SelectorRubro value={rubro} onChange={setRubro} paraAlta />
                  )}
                </div>
              </>
            )}

            {ultimo && (
              <label className={s.terminos}>
                <input type="checkbox" checked={terminos} onChange={(e) => setTerminos(e.target.checked)} required />
                <span>
                  Acepto los{' '}
                  <Link href="/legal/terminos" target="_blank" rel="noopener noreferrer">
                    Términos y Condiciones
                  </Link>{' '}
                  y la{' '}
                  <Link href="/legal/privacidad" target="_blank" rel="noopener noreferrer">
                    Política de Privacidad
                  </Link>
                  .
                </span>
              </label>
            )}

            {error && (
              <p className={s.error} role="alert">
                {error}
              </p>
            )}

            <button type="submit" className={s.boton} disabled={cargando}>
              {cargando ? 'Creando tu cuenta…' : ultimo ? botonFinal : 'Seguir'}
            </button>
            {ultimo && tipo === 'NEGOCIO' && <p className={s.ayuda}>Sin tarjeta. Si no te sirve, no pagás nada.</p>}
          </form>
        </div>
      )}
    </AuthShell>
  );
}

export default function RegistroPage() {
  return (
    <Suspense fallback={null}>
      <RegistroForm />
    </Suspense>
  );
}
