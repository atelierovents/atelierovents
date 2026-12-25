import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  // Adresse canonique du site : le domaine, pas pages.dev.
  site: 'https://atelierovents.fr',
  integrations: [tailwind(), sitemap()],
});
