import ConfirmarEmail from './ConfirmarEmail';

export const metadata = { title: 'Confirmar email', robots: { index: false } };

export default async function VerificarPage({ params }) {
  const { token } = await params;
  return <ConfirmarEmail token={token} />;
}
