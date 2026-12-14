import { MercadoPagoConfig, Preference, Payment } from 'mercadopago';
import crypto from 'node:crypto';
import { BASE_URL } from './url.js';

// MercadoPago está disponible solo si hay un access token configurado.
// Sin token el sistema funciona en "modo desarrollo": no hay cobro real.
export const mpConfigurado = Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN);

// Sin secreto de webhook no se puede distinguir un aviso real de uno forjado.
export const mpFirmaConfigurada = Boolean(process.env.MERCADOPAGO_WEBHOOK_SECRET);

export const MP_METODO = 'MERCADO_PAGO';

export function mpClient() {
  if (!mpConfigurado) return null;
  return new MercadoPagoConfig({ accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN });
}

function urlsDeRetorno() {
  return {
    back: `${BASE_URL}/plan?mp=retorno`,
    turno: `${BASE_URL}/cobros?mp=retorno`,
    webhook: `${BASE_URL}/api/webhooks/mercadopago`,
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
      statement_descriptor: 'B&T MANAGER',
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

// Valida la firma del webhook según el esquema de MercadoPago:
// x-signature = "ts=<epoch>,v1=<hmac>", manifiesto = "id:<dataId>;request-id:<id>;ts:<ts>;".
// Se rechaza si falta el secreto, si la firma está vencida o si no coincide.
export function verificarFirmaWebhook({ dataId, requestId, firma, ahora = Date.now() }) {
  if (!mpFirmaConfigurada) return { ok: false, motivo: 'sin_secreto' };
  if (!firma || !dataId) return { ok: false, motivo: 'sin_firma' };

  const partes = String(firma)
    .split(',')
    .reduce((acc, par) => {
      const [clave, valor] = par.split('=');
      if (clave && valor) acc[clave.trim()] = valor.trim();
      return acc;
    }, {});

  const ts = partes.ts;
  const v1 = partes.v1;
  if (!ts || !v1) return { ok: false, motivo: 'formato' };

  // MercadoPago manda `ts` en milisegundos o en segundos según la versión del aviso.
  const emitida = Number(ts) > 1e12 ? Number(ts) : Number(ts) * 1000;
  if (!Number.isFinite(emitida) || Math.abs(ahora - emitida) > 10 * 60 * 1000) {
    return { ok: false, motivo: 'expirada' };
  }

  const manifiesto = `id:${String(dataId).toLowerCase()};request-id:${requestId || ''};ts:${ts};`;
  const esperado = crypto
    .createHmac('sha256', process.env.MERCADOPAGO_WEBHOOK_SECRET)
    .update(manifiesto)
    .digest('hex');

  const a = Buffer.from(esperado, 'utf8');
  const b = Buffer.from(String(v1), 'utf8');
  if (a.length !== b.length) return { ok: false, motivo: 'firma' };

  return crypto.timingSafeEqual(a, b) ? { ok: true } : { ok: false, motivo: 'firma' };
}