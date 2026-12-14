'use client';

import { useId, useMemo, useState } from 'react';
import { Combobox as BaseCombobox } from '@base-ui/react/combobox';
import Icono from '@/components/ui/Icono';
import styles from './ComboBox.module.css';

// Combobox con búsqueda (filtra al tipear). Reemplaza a SelectBusqueda.
// Al elegir una opción llama a onSelect(valor). La API es compatible:
//   valueKey, labelKey, secondary (campo secundario), onSelect, placeholder,
//   searchPlaceholder, required, allowClear.
export default function ComboBox({
  label,
  options = [],
  valueKey = 'id',
  labelKey = 'nombre',
  secondary = '',
  placeholder = 'Seleccionar...',
  searchPlaceholder = 'Buscar...',
  required = false,
  onSelect,
  allowClear = true,
  mostrarTodos = false,
  className = '',
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const sinOpciones = options.length === 0;

  const filtradas = useMemo(() => {
    const q = query.trim().toLowerCase();
    return options.filter((o) => {
      const v = String(o[labelKey] || '').toLowerCase();
      const s = secondary && o[secondary] != null ? String(o[secondary]).toLowerCase() : '';
      return !q || v.includes(q) || s.includes(q);
    });
  }, [options, query, labelKey, secondary]);

  const items = useMemo(() => filtradas.map((o) => o[valueKey]), [filtradas, valueKey]);

  const handleSelect = (v) => {
    setSelected(v);
    setQuery('');
    onSelect(v);
  };

  return (
    <div className={`${styles.wrapper} ${className}`}>
      {label && (
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
      )}
      <BaseCombobox.Root
        items={items}
        value={selected}
        onValueChange={handleSelect}
        // Los valores son ids: sin esto, al elegir el cuadro mostraba el número.
        itemToStringLabel={(v) => {
          const o = options.find((x) => x[valueKey] === v);
          return o ? String(o[labelKey] ?? '') : '';
        }}
        inputValue={query}
        onInputValueChange={setQuery}
        onOpenChange={setOpen}
        disabled={sinOpciones}
      >
        <BaseCombobox.InputGroup className={styles.group}>
          <BaseCombobox.Input
            id={id}
            className={styles.input}
            placeholder={open ? searchPlaceholder : sinOpciones ? 'No hay opciones' : placeholder}
            disabled={sinOpciones}
            aria-invalid={required && !selected}
            autoComplete="off"
          />
          <BaseCombobox.Trigger className={styles.chevronBtn} aria-label="Abrir lista">
            <Icono nombre="chevronDown" size={16} />
          </BaseCombobox.Trigger>
        </BaseCombobox.InputGroup>
        <BaseCombobox.Portal>
          <BaseCombobox.Positioner sideOffset={6} className={styles.positioner}>
            <BaseCombobox.Popup className={styles.popup}>
              <BaseCombobox.List className={styles.list}>
                {filtradas.length === 0 ? (
                  <div className={styles.vacio}>
                    {query.trim() ? 'Sin resultados' : 'No hay opciones'}
                  </div>
                ) : (
                  filtradas.map((o) => (
                    <BaseCombobox.Item
                      key={o[valueKey]}
                      value={o[valueKey]}
                      className={styles.item}
                    >
                      <span className={styles.itemMain}>
                        <span className={styles.itemLabel}>{o[labelKey]}</span>
                        {secondary && o[secondary] != null && o[secondary] !== '' && (
                          <span className={styles.itemSec}>{o[secondary]}</span>
                        )}
                      </span>
                      {selected === o[valueKey] && (
                        <Icono nombre="check" size={15} className={styles.check} />
                      )}
                    </BaseCombobox.Item>
                  ))
                )}
              </BaseCombobox.List>
            </BaseCombobox.Popup>
          </BaseCombobox.Positioner>
        </BaseCombobox.Portal>
      </BaseCombobox.Root>
    </div>
  );
}