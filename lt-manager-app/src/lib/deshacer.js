// "Deshacer" de lo que se acaba de cobrar o vender. El servidor decide si todavía se puede.
import { guardar } from '@/lib/guardar';
import { toast } from '@/lib/toast';
import { avisarCobroHecho } from '@/lib/cobroRapido';
import { avisarCaja } from '@/lib/accionesRapidas';

export async function deshacerCobro(pagoId) {
  if (!(await guardar(`/api/cobros/${pagoId}/deshacer`, 'POST'))) return false;
  avisarCobroHecho({ tipo: 'deshecho' });
  toast.info('Listo, ese cobro no cuenta');
  return true;
}

export async function deshacerFiado(turnoId) {
  if (!(await guardar('/api/cobros', 'PATCH', { turnoId, accion: 'DESHACER_FIADO' }))) return false;
  avisarCobroHecho({ tipo: 'deshecho' });
  toast.info('Listo, esa deuda no cuenta');
  return true;
}

export async function deshacerVenta(ventaId) {
  if (!(await guardar(`/api/ventas/${ventaId}`, 'PATCH', { motivo: 'Deshecha al momento' }))) return false;
  avisarCaja();
  toast.info('Listo, esa venta no cuenta y el stock volvió');
  return true;
}
