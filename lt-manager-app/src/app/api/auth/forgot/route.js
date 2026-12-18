import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { firmaRefreshToken } from '@/lib/tokens';
import { enviarEmail, emailConfigurado } from '@/lib/email';
import { ipDe, claveDe, excedido, respuestaLimite } from '@/lib/rateLimit';

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    if (!email) return NextResponse.json({ error: 'Ingresá tu email' }, { status: 400 });

    // Este endpoint manda un email por pedido: sin tope es un cañón de correo
    // contra un third party, pago por el medio.
    const bloqueado = await excedido([
      { clave: claveDe('forgot:ip', ipDe(request)), limite: 5 },
      { clave: claveDe('forgot:cuenta', email), limite: 3 },
    ]);
    if (bloqueado) {
      return respuestaLimite(bloqueado, 'Demasiados pedidos de recuperación. Probá en un rato.');
    }

    const usuario = await prisma.usuario.findUnique({ where: { email } });
    const token = firmaRefreshToken(usuario ? email : `noexiste-${Date.now()}@invalid.com`, usuario?.sesionVersion ?? 0);
    if (usuario) {
      const resetUrl = `${process.env.APP_URL || 'http://localhost:3000'}/reset/${token}`;
      if (emailConfigurado) {
        await enviarEmail({
          to: email,
          subject: 'Recuperá tu contraseña de B&T Manager',
          text: `Hola ${usuario.nombre || ''},\n\nRecibimos un pedido para recuperar la contraseña de tu cuenta.\nAbrí este link para elegir una nueva: ${resetUrl}\n\nSi no fuiste vos, ignorá este mensaje.\n\nEl equipo de B&T Manager`,
          html: `
            <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px">
              <h2 style="margin:0 0 8px">Hola ${usuario.nombre || ''} 👋</h2>
              <p style="color:#49454f;line-height:1.6;margin:0 0 16px">
                Recibimos un pedido para recuperar la contraseña de tu cuenta en B&T Manager.
              </p>
              <a href="${resetUrl}" style="display:inline-block;background:#0f5b47;color:#fff;padding:12px 20px;border-radius:9999px;font-weight:700;text-decoration:none">
                Elegir una nueva contraseña
              </a>
              <p style="color:#49454f;font-size:14px;line-height:1.6;margin:20px 0 0">
                Si no fuiste vos quien lo pidió, ignorá este mensaje y tu contraseña seguirá igual.
              </p>
            </div>`,
        });
      } else if (process.env.NODE_ENV !== 'production') {
        // Modo local sin Resend: el cliente muestra el link directamente.
        // Nunca en producción — devolver el link de reset por la API permitiría
        // tomar cuentas ajenas sin pasar por el email.
        return NextResponse.json({ ok: true, link: `/reset/${token}` });
      }
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[auth/forgot]', error);
    return NextResponse.json({ error: 'Error al generar el link' }, { status: 500 });
  }
}