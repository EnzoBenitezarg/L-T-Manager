import { Red_Hat_Display, Red_Hat_Text } from 'next/font/google';
import './globals.css';
import { ToastProvider } from '@/components/ui/Toast';
import Confirmador from '@/components/ui/Confirmador';
import CookieBanner from '@/components/ui/CookieBanner';

const titulo = Red_Hat_Display({ subsets: ['latin'], display: 'swap', variable: '--font-titulo' });
const texto = Red_Hat_Text({ subsets: ['latin'], display: 'swap', variable: '--font-texto' });

export const metadata = {
  title: 'B&T Manager',
  description:
    'Reservá turnos online y gestioná tu negocio en una sola app. Turnos, clientes, cobros y stock sin reemplazar tu WhatsApp.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="es" suppressHydrationWarning className={`${titulo.variable} ${texto.variable}`}>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=window.localStorage.getItem('lt-theme')||window.localStorage.getItem('lt-tema');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.setAttribute('data-theme','dark');}}catch(e){}})();`,
          }}
        />
        <ToastProvider>{children}</ToastProvider>
        <Confirmador />
        <CookieBanner />
      </body>
    </html>
  );
}
