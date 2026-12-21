import cloudflare from '@astrojs/cloudflare';
// @ts-check
import { defineConfig, envField } from 'astro/config';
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
  site: 'https://state-of-flutter.dev',
  env: {
    schema: {
      // Read at runtime from Cloudflare secrets (wrangler secret put) or .env in dev, never inlined in the bundle
      PB_SUPERUSER_TOKEN: envField.string({ context: 'server', access: 'secret', optional: true }),
      TURNSTILE_SECRET_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
  output: 'server',
  adapter: cloudflare(),
  integrations: [
    vue({ devtools: true }),
    // /survey creates a record per visit, /admin is private, /results is hidden until its publishing date
    // shortcut: the sitemap is built at deploy time, so /results joins it only if you drop it here after publishing
    sitemap({ filter: (page) => !['/survey', '/results', '/admin'].some((path) => page.includes(path)) }),
  ]
});