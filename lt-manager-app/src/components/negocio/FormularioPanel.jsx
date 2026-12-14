'use client';

import { confirmar } from '@/lib/confirmar';
import { useState, useEffect, useCallback } from 'react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Icono from '@/components/ui/Icono';
import { toast } from '@/lib/toast';
import styles from './FormularioPanel.module.css';

const TIPOS = ['TEXTO', 'SELECT', 'SI_NO'];
const TIPO_LABEL = { TEXTO: 'Texto', SELECT: 'Opciones', SI_NO: 'Sí / No' };
const PREGUNTA_VACIA = { tipo: 'TEXTO', texto: '', opciones: '', obligatoria: true };

function PreguntaEditable({ pregunta, onChange, onRemove }) {
  return (
    <div className={styles.preguntaRow}>
      <div className={styles.preguntaHead}>
        <span className={styles.preguntaNum}>?</span>
        <select
          className={styles.tipoSelect}
          value={pregunta.tipo}
          onChange={(e) => onChange({ ...pregunta, tipo: e.target.value })}
          aria-label="Tipo de pregunta"
        >
          {TIPOS.map((t) => (
            <option key={t} value={t}>{TIPO_LABEL[t]}</option>
          ))}
        </select>
        <label className={styles.obligatoria}>
          <input
            type="checkbox"
            checked={pregunta.obligatoria}
            onChange={(e) => onChange({ ...pregunta, obligatoria: e.target.checked })}
          />
          Obligatoria
        </label>
        <button type="button" className={styles.quitar} onClick={onRemove} aria-label="Quitar pregunta">
          <Icono nombre="x" size={14} />
        </button>
      </div>
      <Input
        label="Pregunta"
        value={pregunta.texto}
        onChange={(e) => onChange({ ...pregunta, texto: e.target.value })}
        placeholder={`Ej: ${pregunta.tipo === 'SELECT' ? '¿Qué color de tinte preferís?' : pregunta.tipo === 'SI_NO' ? '¿Venís con tu propia toallita?' : '¿Tenés alguna alergia?'}`}
      />
      {pregunta.tipo === 'SELECT' && (
        <Input
          label="Opciones (separadas por coma)"
          value={pregunta.opciones}
          onChange={(e) => onChange({ ...pregunta, opciones: e.target.value })}
          placeholder="Rubio, Castaño, Negro"
        />
      )}
    </div>
  );
}

export default function FormularioPanel() {
  const [formularios, setFormularios] = useState(null);
  const [edicion, setEdicion] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    const r = await fetch('/api/formularios');
    const d = await r.json().catch(() => []);
    setFormularios(Array.isArray(d) ? d : []);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const empezarEdicion = () => {
    setError('');
    setEdicion({
      id: null,
      nombre: 'Formulario de reserva',
      activo: true,
      preguntas: [PREGUNTA_VACIA],
    });
  };

  const editarForm = (f) => {
    setError('');
    setEdicion({
      id: f.id,
      nombre: f.nombre,
      activo: f.activo,
      preguntas: f.preguntas.map((p) => ({
        id: p.id,
        tipo: p.tipo,
        texto: p.texto,
        opciones: p.opciones ? p.opciones.join(', ') : '',
        obligatoria: p.obligatoria,
      })),
    });
  };

  const actualizarPregunta = (i, pregunta) =>
    setEdicion((prev) => ({
      ...prev,
      preguntas: prev.preguntas.map((p, j) => (j === i ? pregunta : p)),
    }));

  const agregarPregunta = () =>
    setEdicion((prev) => ({ ...prev, preguntas: [...prev.preguntas, PREGUNTA_VACIA] }));

  const quitarPregunta = (i) =>
    setEdicion((prev) => ({
      ...prev,
      preguntas: prev.preguntas.filter((_, j) => j !== i),
    }));

  const guardar = async () => {
    setSaving(true);
    setError('');
    try {
      const preguntas = edicion.preguntas
        .filter((p) => p.texto.trim())
        .map((p) => ({
          tipo: p.tipo,
          texto: p.texto.trim(),
          opciones: p.opciones,
          obligatoria: p.obligatoria,
        }));
      const res = await fetch(edicion.id ? `/api/formularios/${edicion.id}` : '/api/formularios', {
        method: edicion.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: edicion.nombre, activo: edicion.activo, preguntas }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'No se pudo guardar');
      toast.success(edicion.id ? 'Formulario actualizado' : 'Formulario creado');
      setEdicion(null);
      await cargar();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleActivo = async (f) => {
    const res = await fetch(`/api/formularios/${f.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activo: !f.activo }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || 'No se pudo cambiar el estado');
      return;
    }
    await cargar();
  };

  const eliminar = async (f) => {
    if (!(await confirmar(`¿Eliminar "${f.nombre}"?`, { detalle: 'Se borran también sus preguntas.' }))) return;
    await fetch(`/api/formularios/${f.id}`, { method: 'DELETE' });
    toast.success('Formulario eliminado');
    await cargar();
  };

  if (edicion) {
    return (
      <div className={styles.editor}>
        <div className={styles.editorHead}>
          <Input
            label="Nombre del formulario"
            value={edicion.nombre}
            onChange={(e) => setEdicion({ ...edicion, nombre: e.target.value })}
            placeholder="Formulario de reserva"
          />
          <label className={styles.activoRow}>
            <span className={styles.activoLabel}>
              {edicion.activo ? 'El formulario está activo' : 'El formulario está inactivo'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={edicion.activo}
              className={`${styles.switch} ${edicion.activo ? styles.switchOn : ''}`}
              onClick={() => setEdicion({ ...edicion, activo: !edicion.activo })}
            >
              <span className={styles.switchKnob} />
            </button>
          </label>
        </div>

        <p className={styles.hint}>
          Las preguntas se muestran al cliente en la página pública después de elegir la hora. Si el
          formulario está activo, es el único que se muestra.
        </p>

        <div className={styles.preguntas}>
          {edicion.preguntas.map((p, i) => (
            <PreguntaEditable
              key={i}
              pregunta={p}
              onChange={(np) => actualizarPregunta(i, np)}
              onRemove={() => quitarPregunta(i)}
            />
          ))}
          {edicion.preguntas.length === 0 && (
            <div className={styles.sinPreguntas}>Todavía no hay preguntas.</div>
          )}
        </div>

        <div className={styles.acciones}>
          <Button variant="secondary" type="button" size="sm" onClick={agregarPregunta}>
            <Icono nombre="plus" size={15} /> Agregar pregunta
          </Button>
          <div className={styles.accionesDer}>
            <Button variant="secondary" type="button" onClick={() => setEdicion(null)}>
              Cancelar
            </Button>
            <Button type="button" onClick={guardar} disabled={saving || !edicion.nombre.trim()}>
              {saving ? 'Guardando...' : 'Guardar formulario'}
            </Button>
          </div>
        </div>

        {error && <div className={styles.error}>{error}</div>}
      </div>
    );
  }

  if (formularios === null) {
    return <div className={styles.cargando}>Cargando...</div>;
  }

  return (
    <div className={styles.lista}>
      {formularios.length === 0 ? (
        <div className={styles.vacio}>
          <div className={styles.vacioIcono}><Icono nombre="fileText" size={22} /></div>
          <p>
            Aún no hay formularios. Creá un cuestionario para que tus clientes lo completen al
            reservar online (por ejemplo, alergias, preferencias o datos para su turno).
          </p>
          <Button type="button" onClick={empezarEdicion}>
            <Icono nombre="plus" size={15} /> Crear formulario
          </Button>
        </div>
      ) : (
        <>
          <div className={styles.listaHead}>
            <span className={styles.listaInfo}>
              {formularios.filter((f) => f.activo).length} activo sobre {formularios.length} formulario{formularios.length !== 1 ? 's' : ''}
            </span>
            <Button type="button" size="sm" onClick={empezarEdicion}>
              <Icono nombre="plus" size={15} /> Crear formulario
            </Button>
          </div>
          {formularios.map((f) => (
            <div key={f.id} className={`${styles.fila} ${f.activo ? styles.filaActiva : ''}`}>
              <div className={styles.filaInfo}>
                <div className={styles.filaNombre}>
                  {f.nombre}
                  <span className={`${styles.estado} ${f.activo ? styles.estadoActivo : ''}`}>
                    {f.activo ? 'Activo' : 'Inactivo'}
                  </span>
                </div>
                <div className={styles.filaMeta}>
                  {f.preguntas.length} pregunta{f.preguntas.length !== 1 ? 's' : ''}
                  {f.activo && ' · se muestra en la página de reservas'}
                </div>
              </div>
              <div className={styles.filaAcciones}>
                <Button type="button" size="sm" variant="ghost" onClick={() => toggleActivo(f)}>
                  {f.activo ? 'Desactivar' : 'Activar'}
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={() => editarForm(f)}>
                  Editar
                </Button>
                <button type="button" className={styles.eliminar} onClick={() => eliminar(f)} aria-label="Eliminar formulario">
                  <Icono nombre="trash" size={16} />
                </button>
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}