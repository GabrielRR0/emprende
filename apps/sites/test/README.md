# test

Vitest con la configuración de Astro (`vitest.config.ts`), un archivo a la vez.

- `request-target`, `routing`, `site-api`, `http`: hosts, rutas por idioma, cliente del API (cabeceras, 404, 500,
  tiempo agotado), entorno de producción y CSP.
- `render`: cada página de cada plantilla en cada idioma de su fixture, con el contenedor de Astro (sin `<script>`, sin
  estilos en línea, hreflang solo con inglés), más contenido malicioso (`<script>`, `javascript:`, colores inyectados).
