/**
 * pnpm templates:sync — carga el catalogo de plantillas desde packages/templates/<categoria>/<id>/manifest.ts.
 * Corre en cada despliegue (despues de db:deploy) y en local. Todo o nada: si un manifiesto es invalido, no cambia nada.
 * Sin variables usa la base local de Docker; en produccion toma DATABASE_URL del entorno.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';

if (existsSync('.env')) process.loadEnvFile('.env');
process.env.DATABASE_URL ??= 'postgresql://emprende:emprende@localhost:5434/emprende';
process.env.DIRECT_URL ??= process.env.DATABASE_URL;
// Sin apps/api/.env (en desarrollo el API toma su entorno de docker-compose) se usan los mismos valores de desarrollo.
// En produccion no sirven: production-guard los rechaza y el script no arranca.
process.env.JWT_ACCESS_SECRET ??= 'dev-access-secret-change-me-0123456789';
process.env.JWT_REFRESH_SECRET ??= 'dev-refresh-secret-change-me-0123456789';
process.env.ENCRYPTION_KEY ??= 'dev-encryption-key-change-me-0123456789abcdef';

const TEMPLATES_ROOT = resolve(__dirname, '../../../packages/templates');

async function main() {
  // Se importan despues de fijar el entorno: la configuracion se valida al cargar el modulo.
  const { AppModule } = await import('../src/app.module');
  const { templatesSyncCommand } = await import('../src/modules/templates');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const r = await templatesSyncCommand(app, TEMPLATES_ROOT);
    console.log(`Plantillas: ${r.created.length} nuevas, ${r.updated.length} actualizadas, ${r.unchanged.length} sin cambios, ${r.retired.length} retiradas.`);
    if (r.retired.length > 0) console.log(`Retiradas (ya no estan en el repositorio): ${r.retired.join(', ')}`);
  } finally {
    await app.close();
  }
}

main().catch((error: { response?: { problems?: string[] }; message: string }) => {
  console.error(`[templates:sync] ${error.message}`);
  for (const problem of error.response?.problems ?? []) console.error(`  - ${problem}`);
  process.exit(1);
});
