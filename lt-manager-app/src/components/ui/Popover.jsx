'use client';

import { Popover as BasePopover } from '@base-ui/react/popover';
import styles from './Popover.module.css';

// Popover accesible y responsivo sobre Base UI.
// Uso:
//   <Popover trigger={<Icono nombre="bell" />} renderTrigger={<button type="button" className={x} />} align="end">
//     ...contenido...
//   </Popover>
export default function Popover({
  trigger,
  renderTrigger,
  children,
  open,
  onOpenChange,
  side = 'bottom',
  align = 'start',
  sideOffset = 8,
  className = '',
  modal = false,
  ...props
}) {
  return (
    <BasePopover.Root open={open} onOpenChange={onOpenChange} modal={modal} {...props}>
      <BasePopover.Trigger render={renderTrigger || <button type="button" />}>
        {trigger}
      </BasePopover.Trigger>
      <BasePopover.Portal>
        <BasePopover.Positioner side={side} align={align} sideOffset={sideOffset} className={styles.positioner}>
          <BasePopover.Popup className={`${styles.popup} ${className}`}>
            {children}
          </BasePopover.Popup>
          <BasePopover.Arrow className={styles.arrow} />
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}