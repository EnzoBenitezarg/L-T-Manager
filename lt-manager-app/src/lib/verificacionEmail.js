// Manda el link para confirmar el email de una cuenta.
import { firmaVerificacionEmail } from './tokens.js';
import { enviarEmail, emailConfigurado } from './email.js';

// Nunca rompe el alta: si el mail falla, se puede reenviar desde el aviso.
// Sin Resend y fuera de producción devuelve el link para mostrarlo en pantalla.
export async function enviarVerificacion(
  usuario,
  { enviar = enviarEmail, configurado = emailConfigurado, produccion = process.env.NODE_ENV === 'production' } = {}
) {
  const ruta = `/verificar/${firmaVerificacionEmail(usuario.id, usuario.email)}`;
  if (!configurado) return produccion ? { enviado: false } : { enviado: false, link: ruta };
  const url = `${process.env.APP_URL || 'http://localhost:3000'}${ruta}`;
  // Sin nombre ni otro texto del usuario: el correo puede ser de otra persona.
  try {
    const { enviado } = await enviar({
      to: usuario.email,
      subject: 'Confirmá tu email en B&T Manager',
      html: `
        <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px">
          <p style="line-height:1.6">Alguien creó una cuenta de B&T Manager con este email. Si fuiste vos, confirmalo:</p>
          <a href="${url}" style="display:inline-block;background:#0f5b47;color:#fff;padding:12px 20px;border-radius:9999px;font-weight:700;text-decoration:none">Confirmar mi email</a>
          <p style="font-size:14px;line-height:1.6">El link vence en 24 horas. Si no fuiste vos, ignorá este mensaje.</p>
        </div>`,
    });
    return { enviado };
  } catch (error) {
    console.error('[verificacion] no se pudo enviar', error);
    return { enviado: false };
  }
}
