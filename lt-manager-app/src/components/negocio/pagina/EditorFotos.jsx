'use client';

import { useRef, useState } from 'react';
import Icono from '@/components/ui/Icono';
import { toast } from '@/lib/toast';
import { confirmar } from '@/lib/confirmar';
import { MAX_FOTOS } from '@/lib/paginaNegocio';
import h from '../HorariosReservas.module.css';
import styles from '../TuPagina.module.css';

const urlFoto = (negocioId, id, tam = 'c') => `/api/publico/${negocioId}/fotos/${id}-${tam}.avif`;

// Una foto de celular pesa 4 a 8 MB. Antes de subirla se achica a 2400 px en el
// navegador: sube en segundos con datos móviles y el servidor la pasa a AVIF.
async function prepararFoto(archivo) {
  if (archivo.size < 2_500_000 || typeof createImageBitmap !== 'function') return archivo;
  try {
    const bmp = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
    const escala = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * escala);
    canvas.height = Math.round(bmp.height * escala);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close?.();
    const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.92));
    return blob || archivo;
  } catch {
    return archivo; // si el navegador no puede, la achica el servidor
  }
}

// Fotos de la página. Se guardan al momento: no esperan a "Guardar cambios".
// `setFotos` recibe la lista nueva (o una función que la calcula).
export default function EditorFotos({ negocioId, fotos, setFotos, editable, max = MAX_FOTOS }) {
  const [subiendo, setSubiendo] = useState(null); // { hechas, total }
  const inputFotos = useRef(null);

  async function subirFotos(lista) {
    const archivos = [...lista].slice(0, max - fotos.length);
    if (!archivos.length) return toast.error(`Llegaste al máximo de ${max} fotos.`);
    setSubiendo({ hechas: 0, total: archivos.length });
    for (const [i, archivo] of archivos.entries()) {
      try {
        const form = new FormData();
        form.append('foto', await prepararFoto(archivo), archivo.name);
        const r = await fetch('/api/pagina/fotos', { method: 'POST', body: form });
        const d = await r.json();
        if (!r.ok) toast.error(`${archivo.name}: ${d.error || 'no se pudo subir'}`);
        else setFotos(d.fotos);
      } catch {
        toast.error(`${archivo.name}: error de conexión`);
      }
      setSubiendo({ hechas: i + 1, total: archivos.length });
    }
    setSubiendo(null);
    if (inputFotos.current) inputFotos.current.value = '';
  }

  async function ordenar(orden, textos) {
    const anterior = fotos;
    const porId = new Map(anterior.map((f) => [f.id, f]));
    setFotos(orden.map((id) => porId.get(id))); // se mueve ya, sin esperar
    try {
      const r = await fetch('/api/pagina/fotos', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orden, textos }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setFotos(d.fotos);
    } catch {
      setFotos(anterior);
      toast.error('No se pudo mover la foto');
    }
  }

  function mover(i, delta) {
    const ids = fotos.map((f) => f.id);
    const j = i + delta;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    ordenar(ids);
  }

  async function borrar(foto) {
    if (!(await confirmar('¿Borrar esta foto?', { detalle: 'Deja de verse en tu página y no se puede recuperar.', boton: 'Borrar' }))) return;
    const r = await fetch(`/api/pagina/fotos?id=${foto.id}`, { method: 'DELETE' });
    const d = await r.json();
    if (!r.ok) return toast.error(d.error || 'No se pudo borrar');
    setFotos(d.fotos);
  }

  function guardarTexto(foto, texto) {
    if (texto === (foto.texto || '')) return;
    ordenar(fotos.map((f) => f.id), { [foto.id]: texto });
  }

  return (
    <section className={h.bloque} aria-labelledby="tp-fotos">
      <div className={h.fila}>
        <div className={h.filaTexto}>
          <h2 className={h.titulo} id="tp-fotos">Fotos</h2>
          <p className={h.ayuda}>La primera es la portada. Subí fotos del local, del equipo o de tus trabajos. Se guardan apenas las subís.</p>
        </div>
        <span className={styles.contador}>{fotos.length}/{max}</span>
      </div>

      <ul className={styles.fotos}>
        {fotos.map((f, i) => (
          <li key={f.id} className={styles.foto}>
            <div className={styles.fotoMarco}>
              {/* Ya es AVIF optimizado al subir: next/image la procesaría dos veces. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urlFoto(negocioId, f.id)} alt={f.texto || `Foto ${i + 1}`} width={f.ancho} height={f.alto} loading="lazy" />
              {i === 0 && <span className={styles.portada}>Portada</span>}
            </div>
            {editable && (
              <>
                <input
                  className={styles.fotoTexto}
                  defaultValue={f.texto}
                  placeholder="¿Qué se ve? (opcional)"
                  aria-label={`Descripción de la foto ${i + 1}`}
                  maxLength={140}
                  onBlur={(e) => guardarTexto(f, e.target.value.trim())}
                />
                <div className={styles.fotoAcciones}>
                  <button type="button" onClick={() => mover(i, -1)} disabled={i === 0} aria-label="Mover antes">
                    <Icono nombre="chevronLeft" size={18} />
                  </button>
                  <button type="button" onClick={() => mover(i, 1)} disabled={i === fotos.length - 1} aria-label="Mover después">
                    <Icono nombre="chevronRight" size={18} />
                  </button>
                  {i > 0 && (
                    <button type="button" className={styles.hacerPortada} onClick={() => ordenar([f.id, ...fotos.filter((x) => x.id !== f.id).map((x) => x.id)])}>
                      Portada
                    </button>
                  )}
                  <button type="button" className={styles.borrarFoto} onClick={() => borrar(f)} aria-label="Borrar foto">
                    <Icono nombre="trash" size={17} />
                  </button>
                </div>
              </>
            )}
          </li>
        ))}

        {editable && fotos.length < max && (
          <li>
            <label
              className={`${styles.subir} ${subiendo ? styles.subirOcupado : ''}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (!subiendo) subirFotos(e.dataTransfer.files);
              }}
            >
              <input
                ref={inputFotos}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                multiple
                disabled={!!subiendo}
                onChange={(e) => subirFotos(e.target.files)}
                className={styles.oculto}
              />
              <Icono nombre={subiendo ? 'refresh' : 'upload'} size={22} />
              <span className={styles.subirTitulo}>
                {subiendo ? `Subiendo ${Math.min(subiendo.hechas + 1, subiendo.total)} de ${subiendo.total}…` : 'Subir fotos'}
              </span>
              {!subiendo && <span className={styles.subirAyuda}>JPG, PNG o WebP. Las optimizamos solas.</span>}
            </label>
          </li>
        )}
      </ul>
    </section>
  );
}
