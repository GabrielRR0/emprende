// Sitios publicos (Astro SSR): <slug>.<SITES_BASE_URL>, /s/<slug> y la landing. Ver README.md.
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';
import vue from '@astrojs/vue';
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';

const onVercel = process.env.VERCEL === '1';

export default defineConfig({
  output: 'server',
  adapter: onVercel ? vercel() : node({ mode: 'standalone' }),
  integrations: [vue()],
  server: { port: 4321 },
  devToolbar: { enabled: false },
  // Sin markdown en los sitios: Shiki pondria estilos en linea que el CSP no permite.
  markdown: { syntaxHighlight: false },
  security: {
    checkOrigin: true,
    // CSP en <meta> con hashes de cada script y estilo que Astro arma (sin 'unsafe-inline'). Lo que un <meta> no puede
    // decir (frame-ancestors) va como cabecera en src/middleware.ts.
    csp: {
      // Turnstile (verificacion humana de los formularios de la tienda) carga su script y su iframe desde Cloudflare.
      scriptDirective: { resources: ["'self'", 'https://challenges.cloudflare.com'] },
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        'frame-src https://challenges.cloudflare.com',
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
    },
  },
  vite: {
    // @app/shared se usa desde su fuente TS (el dist es CommonJS para el API).
    resolve: { alias: { '@app/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)) } },
    // En desarrollo cada sitio se abre como <slug>.localhost:4321.
    server: { allowedHosts: ['.localhost'] },
  },
});
