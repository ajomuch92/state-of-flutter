import cloudflare from '@astrojs/cloudflare';
// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import vue from '@astrojs/vue';

// https://astro.build/config
export default defineConfig({
  vite: {
    plugins: [tailwindcss()],
    define: {
      'process.env.POCKETBASE_URL': JSON.stringify(process.env.POCKETBASE_URL)
    }
  },
  site: 'https://www.stateofflutter.dev',
  output: 'server',
  adapter: cloudflare(),
  integrations: [
    vue({ devtools: true }),
    // Keep /results out of the sitemap while it is hidden; drop the filter once RESULTS_PUBLIC=true
    sitemap({ filter: (page) => !page.includes('/results') }),
  ]
});