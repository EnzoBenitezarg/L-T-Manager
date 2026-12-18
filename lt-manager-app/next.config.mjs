/** @type {import('next').NextConfig} */

import { RUTAS_PANEL } from './src/lib/pantallasPanel.mjs';

const esDev = process.env.NODE_ENV === 'development';

// CSP estático, la variante que Next documenta para apps que no usan nonces
// (node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md).
// Bloquea clickjacking, inyección de <base>, secuestro de formularios, plugins y
// mixed content. No bloquea scripts inline: para eso hacen falta nonces, que
// obligarían a renderizar en cada request las landings y a meter nonce a mano en
// los ~20 componentes con estilos inline. Es el upgrade pendiente, no un descuido.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${esDev ? " 'unsafe-eval'" : ''}`,
  // 'unsafe-inline' en style-src no es opcional: los atributos style={} de los
  // componentes (Gráficos, Timeline, skeletons) no los cubre un nonce.
  "style-src 'self' 'unsafe-inline'",
  // https: porque el logo del negocio es una URL libre guardada en la base y se
  // renderiza en <img> en las páginas públicas de reserva.
  "img-src 'self' blob: data: https:",
  "font-src 'self'",
  // El HMR de next dev y algunos workers usan websockets y blob:.
  `connect-src 'self'${esDev ? ' ws: wss:' : ''}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  // Solo en producción: en desarrollo rompería http://localhost y el acceso
  // desde el celular en la red local.
  ...(esDev ? [] : ['upgrade-insecure-requests']),
].join('; ');

const headersSeguridad = [
  { key: 'Content-Security-Policy', value: csp },
  // Refuerzo de frame-ancestors para clientes viejos que ignoran CSP.
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // La app no usa cámara, micrófono ni geolocalización (verificado: no hay
  // getUserMedia ni geolocation en src/).
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), usb=()',
  },
  ...(esDev
    ? []
    : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]),
];

const nextConfig = {
  // Permitir accesos desde la red local (probar en celular con el mismo WiFi)
  allowedDevOrigins: ['192.168.1.43'],
  // No anunciar la versión de Next ni el framework.
  poweredByHeader: false,
  // Los errores y avisos del navegador salen también en la terminal de `next dev`:
  // así abrir-bt-manager.bat los junta con los del servidor (scripts/depurar.mjs).
  logging: { browserToTerminal: 'warn' },
  // La caché en disco de `next dev` se corrompió y daba 404 en rutas que existen
  // (/api/clientes/[id], /api/auth/login). Sin ella el primer arranque tarda un poco más.
  experimental: { turbopackFileSystemCacheForDev: false },
  async headers() {
    return [
      { source: '/(.*)', headers: headersSeguridad },
      // Pantalla dividida: el panel puede mostrar sus propias pantallas en un marco.
      // Solo desde este mismo sitio y solo esas rutas; de afuera sigue prohibido.
      {
        source: `/:pantalla(${RUTAS_PANEL.join('|')})/:resto*`,
        headers: [
          { key: 'Content-Security-Policy', value: csp.replace("frame-ancestors 'none'", "frame-ancestors 'self'") },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
      // La vista previa de "Tu página" muestra la página pública dentro de un
      // marco del propio panel. Solo ahí se permite enmarcar, y solo desde este
      // mismo sitio. Gana porque va después (Next aplica la última coincidencia).
      {
        source: '/reservar/:negocioId',
        has: [{ type: 'query', key: 'previa', value: '1' }],
        headers: [
          { key: 'Content-Security-Policy', value: csp.replace("frame-ancestors 'none'", "frame-ancestors 'self'") },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
    ];
  },
};

export default nextConfig;
