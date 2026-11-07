import { Inter, Plus_Jakarta_Sans, Baloo_2 } from 'next/font/google';
import './globals.css';
import Providers from '@/components/Providers';
import { ToastProvider } from '@/components/ui/Toast';
import CookieBanner from '@/components/ui/CookieBanner';

const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-jakarta' });
const baloo = Baloo_2({ subsets: ['latin'], display: 'swap', variable: '--font-baloo' });

export const metadata = {
  title: 'B&T Manager',
  description:
    'Reservá turnos online y gestioná tu negocio en una sola app. Turnos, clientes, cobros y stock sin reemplazar tu WhatsApp.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="es" className={`${inter.variable} ${jakarta.variable} ${baloo.variable}`}>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=window.localStorage.getItem('lt-theme')||window.localStorage.getItem('lt-tema');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.setAttribute('data-theme','dark');}}catch(e){}})();`,
          }}
        />
        <Providers>
          <ToastProvider>{children}</ToastProvider>
        </Providers>
        <CookieBanner />
      </body>
    </html>
  );
}
