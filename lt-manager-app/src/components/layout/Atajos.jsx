'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Modal from '@/components/ui/Modal';
import { openCommandPalette } from '@/components/ui/CommandPalette';
import { armarMenu } from '@/lib/menu';
import { abrirAtajos, abrirNuevo, escucharAtajos, hacerAccion, tocarMilo } from '@/lib/accionesRapidas';
import { abrirAlLado, alternarDividida } from '@/lib/dividir';
import { aplicarLetra } from '@/lib/letra';
import styles from './Atajos.module.css';

const CLAVE = 'bt-atajos';
const LETRAS = { c: 'cobrar', t: 'turno', v: 'vender', g: 'gasto', u: 'cliente' };

// No se disparan mientras se escribe ni con una ventana abierta.
const ocupado = (objetivo) => objetivo?.closest?.('input, textarea, select, [contenteditable="true"], [role="listbox"], [role="menu"]')
  || document.querySelector('[role="dialog"][aria-modal="true"], dialog[open]');

export default function Atajos({ negocio, miembro }) {
  useEffect(() => { aplicarLetra(); }, []);
  const router = useRouter();
  const menu = useMemo(() => armarMenu(negocio, miembro), [negocio, miembro]);
  const [ayuda, setAyuda] = useState(false);
  const [activos, setActivos] = useState(true);

  useEffect(() => { setActivos(localStorage.getItem(CLAVE) !== 'no'); }, []);
  useEffect(() => escucharAtajos(() => setAyuda(true)), []);

  useEffect(() => {
    const tecla = (e) => {
      if (e.key === 'Escape') { setAyuda(false); return; }
      if (!activos || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || ocupado(e.target)) return;

      // Los números se leen por la tecla física: con Shift dan símbolos distintos según el teclado.
      const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
      if (n) {
        const seccion = menu.secciones[n - 1];
        if (!seccion) return;
        e.preventDefault();
        if (e.shiftKey) abrirAlLado(seccion.href); else router.push(seccion.href);
        return;
      }
      const k = e.key.toLowerCase();
      const accion = menu.acciones.find((a) => a.id === LETRAS[k]);
      const hacer = accion ? () => hacerAccion(accion, router)
        : { n: abrirNuevo, m: tocarMilo, d: alternarDividida, '/': () => openCommandPalette(), '?': abrirAtajos }[k];
      if (!hacer) return;
      e.preventDefault();
      hacer();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [activos, menu, router]);

  if (!ayuda) return null;

  const grupos = [
    ['Ir a una pantalla', menu.secciones.map((s, i) => [String(i + 1), s.label])],
    ['Hacer algo', [['N', 'Nuevo'], ...menu.acciones.map((a) => [Object.keys(LETRAS).find((k) => LETRAS[k] === a.id).toUpperCase(), a.label])]],
    ['Pantalla dividida', [['D', 'Abrir o cerrar la segunda pantalla'], ['Shift + 1 a 5', 'Abrir una sección al costado'], ['Alt + clic', 'Abrir un enlace al costado'], ['Clic derecho', 'Elegir dónde abrirlo'], ['Arrastrar', 'Soltar un enlace a la derecha']]],
    ['Ayuda', [['Ctrl + K  o  /', 'Buscar'], ['M', 'Hablar con Milo'], ['?', 'Ver esta lista'], ['Esc', 'Cerrar']]],
  ];

  return (
    <Modal title="Atajos de teclado" size="lg" onClose={() => setAyuda(false)}>
      <div className={styles.grupos}>
        {grupos.map(([titulo, filas]) => (
          <section key={titulo}>
            <h3>{titulo}</h3>
            <dl>
              {filas.map(([k, que]) => (
                <div key={k}><dt><kbd>{k}</kbd></dt><dd>{que}</dd></div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <label className={styles.prender}>
        <input
          type="checkbox"
          checked={activos}
          onChange={(e) => { setActivos(e.target.checked); localStorage.setItem(CLAVE, e.target.checked ? 'si' : 'no'); }}
        />
        Usar atajos de una sola tecla (Ctrl + K y Alt + clic funcionan siempre)
      </label>
    </Modal>
  );
}
