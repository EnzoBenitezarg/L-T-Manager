import { SEGMENTOS_VISIBLES } from '@/lib/landingRubros';

export default function sitemap() {
  const base = process.env.APP_URL || 'http://localhost:3000';

  const legales = ['privacidad', 'terminos', 'cookies', 'seguridad'].map((slug) => ({
    url: `${base}/legal/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'yearly',
    priority: 0.3,
  }));

  return [
    {
      url: `${base}/`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${base}/reservar`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${base}/registro`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${base}/login`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.4,
    },
    ...SEGMENTOS_VISIBLES.map((s) => ({
      url: `${base}/para/${s.slug}`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    })),
    ...legales,
  ];
}