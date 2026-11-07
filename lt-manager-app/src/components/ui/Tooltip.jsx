'use client';

import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import styles from './Tooltip.module.css';

// Tooltip liviano sobre Base UI.
// Uso:
//   <Tooltip label="Abrir agenda">
//     <button type="button">…</button>
//   </Tooltip>
// El `children` DEBE ser un elemento renderizable (se fusiona con render={children}).
export default function Tooltip({ label, side = 'top', delay = 350, children }) {
  return (
    <BaseTooltip.Provider>
      <BaseTooltip.Root delay={delay}>
        <BaseTooltip.Trigger render={children} />
        <BaseTooltip.Portal>
          <BaseTooltip.Positioner side={side} sideOffset={6} className={styles.positioner}>
            <BaseTooltip.Popup className={styles.popup}>{label}</BaseTooltip.Popup>
          </BaseTooltip.Positioner>
        </BaseTooltip.Portal>
      </BaseTooltip.Root>
    </BaseTooltip.Provider>
  );
}