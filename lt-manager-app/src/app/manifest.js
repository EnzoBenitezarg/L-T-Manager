export default function manifest() {
  return {
    name: 'B&T Manager',
    short_name: 'B&T',
    description: 'Turnos, cobros y stock para negocios chicos, sin salir de WhatsApp.',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#06060A',
    theme_color: '#8B5CF6',
    lang: 'es-AR',
    icons: [
      { src: '/favicon.ico', sizes: 'any', type: 'image/x-icon' },
      { src: '/logo.jpg', sizes: '512x512', type: 'image/jpeg', purpose: 'any' },
    ],
  };
}
