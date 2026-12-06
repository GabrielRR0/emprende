// Configuracion de Prisma: esquema dividido por tema y carpeta de migraciones ARMADA por scripts/db.ts.
// La fuente de verdad de las migraciones es prisma/migrations-src/<tema>/ (ver prisma/README.md).
// Nota: con este archivo Prisma no carga .env solo; scripts/db.ts y Docker pasan DATABASE_URL.
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema',
  migrations: { path: 'prisma/migrations' },
});
