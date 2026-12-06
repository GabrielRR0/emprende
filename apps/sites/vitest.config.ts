/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

// Usa la misma configuracion de Vite que Astro (alias de @app/shared y el compilador de .astro) para renderizar
// plantillas con el contenedor de Astro. Un archivo a la vez: cuida la memoria.
export default getViteConfig({
  test: { include: ['test/**/*.test.ts'], fileParallelism: false },
});
