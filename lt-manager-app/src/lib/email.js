// Envío de emails vía Resend.
// Si RESEND_API_KEY no está configurada, no envía: devuelve el estado "configurado:false"
// para que los flujos que lo necesiten puedan mostrar el link directamente (modo local).

export const emailConfigurado = Boolean(process.env.RESEND_API_KEY);

const FROM = process.env.RESEND_FROM || 'B&T Manager <onboarding@resend.dev>';

export async function enviarEmail({ to, subject, text, html }) {
  if (!emailConfigurado) return { enviado: false, motivo: 'SIN_CONFIGURAR' };

  const payload = { from: FROM, to, subject };
  if (html) payload.html = html;
  else if (text) payload.text = text;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const detalle = await res.text().catch(() => '');
    return { enviado: false, motivo: 'ERROR', detalle };
  }
  return { enviado: true };
}