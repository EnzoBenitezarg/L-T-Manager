import { MercadoPagoConfig, Preference, Payment } from 'mercadopago';

// MercadoPago está disponible solo si hay un access token configurado.
// Sin token el sistema funciona en "modo desarrollo": no hay cobro real.
export const mpConfigurado = Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN);

export const MP_METODO = 'MERCADO_PAGO';

export function mpClient() {
  if (!mpConfigurado) return null;
  return new MercadoPagoConfig({ accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN });
}

function urlsDeRetorno() {
  const base = process.env.APP_URL || 'http://localhost:3000';
  return {
    back: `${base}/plan?mp=retorno`,
    turno: `${base}/cobros?mp=retorno`,
    webhook: `${base}/api/webhooks/mercadopago`,
  };
}

// Crea una preferencia de pago (Checkout Pro).
// externalReference debe identificar la operación: "plan:<userId>:<plan>" o "turno:<turnoId>".
// Devuelve { ok:true, init_point } o { ok:false, motivo }.
export async function crearPreferencia({ externalReference, titulo, montoPesos, email, urlRetorno }) {
  if (!mpConfigurado) return { ok: false, motivo: 'SIN_CONFIGURAR' };
  const client = mpClient();
  const preference = new Preference(client);
  const res = await preference.create({
    body: {
      items: [
        {
          id: externalReference,
          title: titulo,
          quantity: 1,
          unit_price: Number(montoPesos),
          currency_id: 'ARS',
        },
      ],
      payer: email ? { email } : undefined,
      external_reference: externalReference,
      back_urls: {
        success: urlRetorno || urlsDeRetorno().back,
        failure: urlRetorno || urlsDeRetorno().back,
        pending: urlRetorno || urlsDeRetorno().back,
      },
      auto_return: 'approved',
      statement_descriptor: 'L&T AGENDAS',
      notification_url: urlsDeRetorno().webhook,
    },
  });
  return { ok: true, id: Number(res.id), init_point: res.init_point, sandbox_init_point: res.sandbox_init_point };
}

// Consulta el estado de un pago en MercadoPago por su id.
export async function obtenerPago(pagoId) {
  if (!mpConfigurado) return null;
  const client = mpClient();
  const payment = new Payment(client);
  try {
    return await payment.get({ id: Number(pagoId) });
  } catch {
    return null;
  }
}

// Resultado normalizado de un pago consultado.
export function estadoPago(pago) {
  if (!pago) return { estado: 'DESCONOCIDO' };
  return {
    estado: String(pago.status || 'unknown').toUpperCase(),
    detalle: pago.status_detail || '',
    externalReference: pago.external_reference || '',
    metodo: pago.payment_method_id || '',
    monto: Number(pago.transaction_amount) || 0,
    montoAcreditado: Number(pago.transaction_amount_refunded) > 0 ? 0 : Number(pago.transaction_amount) || 0,
    mpId: String(pago.id || ''),
  };
}