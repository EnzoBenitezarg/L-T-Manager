'use client';
import Button from '@/components/ui/Button';
import Icono from '@/components/ui/Icono';
import styles from './boton-imprimir.module.css';

export default function BotonImprimir() {
  return (
    <Button variant="primary" size="sm" className={`${styles.botonImprimir} noPrint`} onClick={() => window.print()}>
      <Icono nombre="print" size={15} />
      Imprimir
    </Button>
  );
}