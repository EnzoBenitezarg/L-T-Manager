import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { exigirNegocio } from '@/lib/apiSegura';

// GET /api/qr -> { dataUrl, url } con el QR de la página pública de reservas
export async function GET(request) {
  const ctx = await exigirNegocio();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;

  const base = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
  const url = `${base.replace(/\/$/, '')}/reservar/${negocio.id}`;

  try {
    const dataUrl = await QRCode.toDataURL(url, {
      width: 480,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#14241f', light: '#ffffff' },
    });
    return NextResponse.json({ dataUrl, url });
  } catch (error) {
    console.error('[qr]', error);
    return NextResponse.json({ error: 'No se pudo generar el QR' }, { status: 500 });
  }
}
