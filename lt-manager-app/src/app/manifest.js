export default function manifest() {
  return {
    name: 'B&T Manager',
    short_name: 'B&T',
    description: 'Turnos, cobros y stock para negocios chicos, sin salir de WhatsApp.',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#f6f9f7',
    theme_color: '#0f5b47',
    lang: 'es-AR',
    icons: [
      { src: '/favicon.ico', sizes: '16x16 32x32 48x48', type: 'image/x-icon' },
      { src: '/logo.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icono-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
