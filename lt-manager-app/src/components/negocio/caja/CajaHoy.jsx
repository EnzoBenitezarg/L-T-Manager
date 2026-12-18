'use client';

import { useCallback, useEffect, useState } from 'react';
import Button from '@/components/ui/Button';
import Cifra from '@/components/ui/Cifra';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { formatearMonto as money, METODO_NOMBRE } from '@/lib/formato';
import { guardar } from '@/lib/guardar';
import { toast } from '@/lib/toast';
import { useCobroHecho } from '@/lib/cobroRapido';
import { useCajaCambio } from '@/lib/accionesRapidas';
import styles from './CajaHoy.module.css';

const dia = (f) => new Date(f).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });

function CerrarCaja({ datos, onListo, onCerrar }) {
  const { caja, resumen, historial } = datos;
  const [apertura, setApertura] = useState(String(caja?.apertura ?? 0));
  const [conteo, setConteo] = useState(caja?.conteoReal != null ? String(caja.conteoReal) : '');
  const [guardando, setGuardando] = useState(false);

  // El servidor ya sumó la apertura guardada; acá se cambia por la que se está escribiendo.
  const esperado = resumen.esperado - resumen.apertura + (Number(apertura) || 0);
  const diferencia = Math.round(Number(conteo) - esperado);
  const metodos = Object.entries(resumen.ingresosPorMetodo).filter(([, monto]) => monto > 0);

  const enviar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    const ok = await guardar('/api/caja', 'POST', {
      apertura: Number(apertura) || 0,
      ...(conteo === '' ? {} : { conteoReal: Number(conteo) }),
    });
    setGuardando(false);
    if (!ok) return;
    toast.success(conteo === '' ? 'Guardaste con cuánto abriste' : 'Caja cerrada');
    onListo();
  };

  return (
    <Modal title="Cerrar caja" size="sm" onClose={onCerrar}>
      <form onSubmit={enviar} className={styles.form}>
        <Input label="¿Con cuánto abriste?" type="number" inputMode="decimal" min="0" step="0.01" value={apertura} onChange={(e) => setApertura(e.target.value)} />
        <dl className={styles.cuenta}>
          {metodos.map(([m, monto]) => <div key={m}><dt>Entró en {(METODO_NOMBRE[m] || m).toLowerCase()}</dt><dd>{money(monto)}</dd></div>)}
          {resumen.propinas > 0 && <div><dt>Propinas</dt><dd>{money(resumen.propinas)}</dd></div>}
          {resumen.gastosHoy > 0 && <div><dt>Salió en gastos</dt><dd>{money(resumen.gastosHoy)}</dd></div>}
          <div className={styles.total}><dt>Tiene que haber en el cajón</dt><dd>{money(esperado)}</dd></div>
        </dl>
        <Input label="Contá los billetes: ¿cuánto hay?" type="number" inputMode="decimal" min="0" step="0.01" value={conteo} onChange={(e) => setConteo(e.target.value)} autoFocus />
        {conteo !== '' && (
          <p className={`${styles.diferencia} ${diferencia < 0 ? styles.falta : ''}`} role="status">
            {diferencia === 0 ? 'La caja cierra justo.' : `${diferencia > 0 ? 'Sobran' : 'Faltan'} ${money(Math.abs(diferencia))}`}
          </p>
        )}
        <Button type="submit" size="lg" disabled={guardando}>{guardando ? 'Guardando...' : conteo === '' ? 'Guardar' : 'Cerrar caja'}</Button>
        {historial.length > 0 && (
          <details className={styles.anteriores}>
            <summary>Cajas anteriores</summary>
            <ul>
              {historial.map((c) => (
                <li key={c.id}>
                  <span>{dia(c.fecha)}</span>
                  <span>Abrió con {money(c.apertura)}</span>
                  <span>{c.conteoReal != null ? `Cerró con ${money(c.conteoReal)}` : 'Sin cerrar'}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </form>
    </Modal>
  );
}

// Lo que pasó hoy con la plata, arriba de todas las pestañas de Caja.
export default function CajaHoy({ puedeCerrar }) {
  const [datos, setDatos] = useState(null);
  const [abierto, setAbierto] = useState(false);

  const cargar = useCallback(async () => {
    if (!puedeCerrar) return;
    const res = await fetch('/api/caja').catch(() => null);
    if (res?.ok) setDatos(await res.json());
  }, [puedeCerrar]);

  useEffect(() => { cargar(); }, [cargar]);
  useCobroHecho(cargar);
  useCajaCambio(cargar);

  const r = datos?.resumen;
  return (
    <header className={styles.caja}>
      <div className={styles.titulo}>
        <h1>Caja de hoy</h1>
        {puedeCerrar && <Button variant="secondary" onClick={() => setAbierto(true)} disabled={!r}>Cerrar caja</Button>}
      </div>
      {puedeCerrar && (
        <dl className={styles.linea}>
          <div><dt>Entró</dt><dd><Cifra cargando={!r} ancho="5ch">{money(r?.totalIngresos || 0)}</Cifra></dd></div>
          <div><dt>Salió</dt><dd><Cifra cargando={!r} ancho="5ch">{money(r?.gastosHoy || 0)}</Cifra></dd></div>
          <div><dt>En el cajón</dt><dd><Cifra cargando={!r} ancho="5ch">{money(r?.esperado || 0)}</Cifra></dd></div>
        </dl>
      )}
      {abierto && r && <CerrarCaja datos={datos} onCerrar={() => setAbierto(false)} onListo={() => { setAbierto(false); cargar(); }} />}
    </header>
  );
}
