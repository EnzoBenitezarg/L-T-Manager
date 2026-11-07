'use client';

import { useMemo, useState } from 'react';
import { DayPicker } from '@daypicker/react';
import { es } from '@daypicker/react/locale';
import Icono from '@/components/ui/Icono';
import Popover from '@/components/ui/Popover';
import { fechaCorta, toDateString } from '@/lib/fecha';
import styles from './DatePicker.module.css';

const CALENDAR = {
  root: styles.rdpRoot,
  months: styles.months,
  month: styles.month,
  month_caption: styles.monthCaption,
  caption_label: styles.captionLabel,
  nav: styles.nav,
  button_previous: styles.buttonPrev,
  button_next: styles.buttonNext,
  chevron: styles.chevron,
  month_grid: styles.monthGrid,
  weeks: styles.weeks,
  weekday: styles.weekday,
  weekdays: styles.weekdays,
  day: styles.day,
  day_button: styles.dayButton,
  today: styles.today,
  outside: styles.outside,
  disabled: styles.disabled,
  focused: styles.focused,
  selected: styles.selected,
};

// Selector de fecha (solamente). value: 'YYYY-MM-DD' | null.
export function DatePicker({
  value,
  onSelect,
  label,
  placeholder = 'Seleccionar fecha',
  allowClear = false,
  name,
  required = false,
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const selectedDate = value ? new Date(`${value}T12:00:00`) : undefined;

  const elegir = (d) => {
    onSelect(d ? toDateString(d) : null);
    setOpen(false);
  };

  return (
    <div className={`${styles.fieldWrap} ${className}`}>
      <Popover
        open={open}
        onOpenChange={setOpen}
        side="bottom"
        align="start"
        sideOffset={6}
        className={styles.calendarPopup}
        renderTrigger={
          <button type="button" className={styles.field} aria-haspopup="dialog">
            <span className={styles.fieldIcon}>
              <Icono nombre="calendar" size={16} />
            </span>
            <span className={value ? styles.fieldValue : styles.fieldPlaceholder}>
              {value ? fechaCorta(value) : placeholder}
            </span>
            <span className={styles.fieldChevron}>
              <Icono nombre="chevronDown" size={14} />
            </span>
          </button>
        }
      >
        <DayPicker
          mode="single"
          locale={es}
          selected={selectedDate}
          onSelect={(d) => elegir(d)}
          defaultMonth={selectedDate || new Date()}
          classNames={CALENDAR}
        />
        <div className={styles.footer}>
          <button
            type="button"
            className={styles.footerBtn}
            onClick={() => elegir(toDateString(new Date()))}
          >
            Hoy
          </button>
          {allowClear && value && (
            <button
              type="button"
              className={styles.footerBtn}
              onClick={() => elegir(null)}
            >
              Quitar
            </button>
          )}
        </div>
      </Popover>
      {name && (
        <input
          type="date"
          name={name}
          value={value || ''}
          onChange={() => {}}
          required={required}
          tabIndex={-1}
          aria-hidden="true"
          className={styles.srInput}
        />
      )}
    </div>
  );
}

// Selector de fecha + hora (15 min). value: 'YYYY-MM-DDTHH:MM' | ''.
// Mantiene el mismo contrato que <input type="datetime-local">.
export function FechaHora({
  value: valueIn = '',
  onChange,
  label,
  placeholder = 'Seleccionar fecha y hora',
  name,
  required = false,
  className = '',
}) {
  const value = valueIn || '';
  const datePart = value.slice(0, 10);
  const timePart = value.slice(11, 16);

  const horas = useMemo(() => {
    const base = [];
    for (let h = 0; h < 24; h += 1) {
      for (let m = 0; m < 60; m += 15) {
        base.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
      }
    }
    if (timePart && !base.includes(timePart)) base.push(timePart);
    return base.sort();
  }, [timePart]);

  const esSlot = timePart && horas.includes(timePart);

  const setFecha = (iso) => {
    const base = iso || toDateString(new Date());
    onChange(`${base}T${timePart || '10:00'}`);
  };

  const setHora = (h) => {
    const base = datePart || toDateString(new Date());
    onChange(`${base}T${h}`);
  };

  return (
    <div className={`${styles.fechaHoraRow} ${className}`}>
      <DatePicker
        value={datePart || null}
        onSelect={setFecha}
        label={label}
        placeholder={placeholder}
      />
      <div className={styles.horaWrap}>
        <label className={styles.labelItem}>Hora</label>
        <select
          className={styles.select}
          value={timePart}
          onChange={(e) => setHora(e.target.value)}
        >
          <option value="" disabled>Seleccionar</option>
          {horas.map((t) => (
            <option key={t} value={t}>
              {t === timePart && !esSlot ? `${t} (actual)` : t}
            </option>
          ))}
        </select>
      </div>
      {name && (
        <input
          type="datetime-local"
          name={name}
          value={value}
          onChange={() => {}}
          required={required}
          tabIndex={-1}
          aria-hidden="true"
          className={styles.srInput}
        />
      )}
    </div>
  );
}

export default DatePicker;