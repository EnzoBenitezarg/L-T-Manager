import './globals.css';

export const metadata = {
  title: 'L&T Agendas',
  description:
    'Reservá turnos online y gestioná tu negocio en una sola app. Turnos, clientes, cobros y stock sin reemplazar tu WhatsApp.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
