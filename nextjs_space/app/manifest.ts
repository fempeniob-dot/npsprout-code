import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'NP Sprout',
    short_name: 'NPSprout',
    description: 'Fill your PMHNP practice in 15 minutes a day — websites, directory listings, referral outreach and handwritten mail.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#23864f',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
}
