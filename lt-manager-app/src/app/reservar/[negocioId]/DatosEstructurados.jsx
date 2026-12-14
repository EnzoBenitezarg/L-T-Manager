import { horariosSchema } from './utilidades';

// Ficha para Google (schema.org LocalBusiness): nombre, dirección, teléfono,
// horarios y fotos. Ayuda a aparecer bien en búsquedas y mapas, sin costo.
export default function DatosEstructurados({ datos, pagina }) {
  const url = typeof window !== 'undefined' ? window.location.href.split('?')[0] : undefined;
  const origen = typeof window !== 'undefined' ? window.location.origin : '';
  const ficha = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: datos.negocio.nombre,
    url,
    description: pagina.descripcion || undefined,
    telephone: pagina.telefono || (pagina.whatsapp ? `+${pagina.whatsapp}` : undefined),
    email: pagina.email || undefined,
    address: pagina.direccion
      ? { '@type': 'PostalAddress', streetAddress: pagina.direccion, addressLocality: pagina.zona || undefined, addressCountry: 'AR' }
      : undefined,
    image: pagina.fotos.slice(0, 3).map((f) => `${origen}/api/publico/${datos.negocio.id}/fotos/${f.id}-g.avif`),
    openingHours: horariosSchema(datos.horarios, datos.reglas),
    legalName: pagina.empresa?.razonSocial || undefined,
    taxID: pagina.empresa?.cuit || undefined,
    sameAs: [pagina.instagram && `https://instagram.com/${pagina.instagram}`, pagina.web].filter(Boolean),
  };
  // "<" escapado: el texto del dueño no puede cerrar la etiqueta <script>.
  const json = JSON.stringify(ficha).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
