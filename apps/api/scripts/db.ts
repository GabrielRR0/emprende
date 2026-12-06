/**
 * Comando unico para la base de datos (equivale a `php artisan migrate`):
 *
 *   pnpm db dev                      aplica migraciones pendientes EN ORDEN y regenera el cliente (desarrollo).
 *                                    Nunca crea migraciones: un cambio de esquema se crea con `db create <tema>`
 *   pnpm db create <tema> <nombre>   crea una migracion nueva SIN aplicarla, dentro de migrations-src/<tema>/
 *   pnpm db deploy                   aplica solo migraciones ya escritas, en orden (produccion / Supabase)
 *   pnpm db status                   muestra que migraciones estan aplicadas o pendientes
 *   pnpm db reset                    borra y recrea la base local (bloqueado fuera de local)
 *
 * Antes de cada comando se arma prisma/migrations/ desde prisma/migrations-src/<tema>/ (orden global por fecha-hora)
 * y se verifica que ninguna migracion ya aplicada haya cambiado. Las migraciones son hacia adelante (no hay "down").
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { blockReason, type DbCommand } from '../src/database/migration-guard';
import {
  adoptNewMigrations,
  assembleMigrations,
  MIGRATION_TOPICS,
  modifiedAfterApplied,
  type TopicMigration,
} from '../src/database/migration-layout';
import { DbSupport } from '../src/support/db';

const LOCAL_URL = 'postgresql://emprende:emprende@localhost:5434/emprende';
const SRC_DIR = 'prisma/migrations-src';
const OUT_DIR = 'prisma/migrations';
const COMMANDS: DbCommand[] = ['dev', 'create', 'deploy', 'status', 'reset', 'push'];

const fail = (message: string): never => {
  console.error(`\n[BLOQUEADO] ${message}\n`);
  process.exit(1);
};

const [command, ...args] = process.argv.slice(2) as [DbCommand, ...string[]];
if (!COMMANDS.includes(command)) fail(`Uso: pnpm db <${COMMANDS.join('|')}>`);

const [topic, name] = args;
if (command === 'create' && (!topic || !name)) fail(`Uso: pnpm db:create <tema> <nombre>. Temas: ${MIGRATION_TOPICS.join(', ')}`);
if (command === 'create' && !(MIGRATION_TOPICS as readonly string[]).includes(topic)) {
  fail(`El tema "${topic}" no existe. Temas: ${MIGRATION_TOPICS.join(', ')} (se agregan en src/database/migration-layout.ts)`);
}

if (existsSync('.env')) process.loadEnvFile('.env'); // apps/api/.env, si existe
const databaseUrl = process.env.DATABASE_URL ?? LOCAL_URL;
const env = { ...process.env, DATABASE_URL: databaseUrl, DIRECT_URL: process.env.DIRECT_URL ?? databaseUrl };

const motivo = blockReason({ command, databaseUrl, nodeEnv: process.env.NODE_ENV });
if (motivo) fail(motivo);

/** Lee _prisma_migrations; si la tabla aun no existe (base nueva) no hay nada aplicado. */
async function appliedMigrations() {
  const client = new DbSupport.PrismaClient({ datasourceUrl: databaseUrl });
  try {
    return await client.$queryRaw<{ migration_name: string; checksum: string }[]>`
      SELECT migration_name, checksum FROM _prisma_migrations WHERE rolled_back_at IS NULL`;
  } catch {
    return [];
  } finally {
    await client.$disconnect();
  }
}

async function main() {
  let migrations: TopicMigration[] = [];
  try {
    migrations = assembleMigrations(SRC_DIR, OUT_DIR);
  } catch (error) {
    fail((error as Error).message);
  }

  if (command !== 'reset') {
    const modified = modifiedAfterApplied(migrations, await appliedMigrations());
    if (modified.length) fail(`Estas migraciones ya aplicadas cambiaron (crea una nueva en vez de editarlas):\n- ${modified.join('\n- ')}`);
  }

  const prismaArgs: Record<DbCommand, string[]> = {
    dev: ['migrate', 'deploy'],
    create: ['migrate', 'dev', '--create-only', '--name', name ?? ''],
    deploy: ['migrate', 'deploy'],
    status: ['migrate', 'status'],
    reset: ['migrate', 'reset', '--force'],
    push: ['db', 'push'],
  };
  const prisma = (prismaCommand: string[]) => spawnSync('npx', ['prisma', ...prismaCommand], { stdio: 'inherit', shell: true, env });
  const result = prisma(prismaArgs[command]);
  if (command === 'dev' && result.status === 0) process.exit(prisma(['generate']).status ?? 1);

  if (command === 'create' && result.status === 0) {
    const created = adoptNewMigrations(SRC_DIR, OUT_DIR, topic, migrations);
    console.log(created.length ? `Migracion creada en ${SRC_DIR}/${topic}/${created.join(', ')}` : 'Sin cambios en el esquema: no se creo migracion.');
  }
  process.exit(result.status ?? 1);
}

void main();
