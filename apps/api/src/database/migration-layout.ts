import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Migraciones agrupadas por tema. Prisma solo entiende una carpeta plana, asi que:
 *   prisma/migrations-src/<tema>/<AAAAMMDDHHMMSS>_<nombre>/migration.sql   (fuente de verdad, versionada)
 *   prisma/migrations/<AAAAMMDDHHMMSS>_<nombre>/migration.sql               (armada aqui, ignorada en git)
 * El orden global es por fecha-hora: corren en el orden en que se crearon aunque esten en carpetas distintas.
 * Para sumar un tema: agregarlo a MIGRATION_TOPICS y crear prisma/schema/<tema>.prisma.
 */
export const MIGRATION_TOPICS = ['auth', 'security', 'settings', 'plans', 'templates', 'sites', 'media', 'catalog', 'locations', 'orders', 'payments', 'leads'] as const;
export type MigrationTopic = (typeof MIGRATION_TOPICS)[number];

const NAME = /^(\d{14})_[a-z0-9_]+$/;
const LOCK_FILE = 'migration_lock.toml';

export interface TopicMigration {
  topic: string;
  name: string;
  timestamp: string;
  dir: string;
}

const dirsIn = (path: string) =>
  existsSync(path) ? readdirSync(path).filter((entry) => statSync(join(path, entry)).isDirectory()) : [];

/**
 * Lee migrations-src y devuelve las migraciones en orden global. Lanza un error con TODOS los problemas:
 * tema sin registrar, carpeta suelta, nombre invalido, falta migration.sql o dos con la misma fecha-hora.
 */
export function collectMigrations(srcDir: string, topics: readonly string[] = MIGRATION_TOPICS): TopicMigration[] {
  const problems: string[] = [];
  const found: TopicMigration[] = [];

  for (const entry of dirsIn(srcDir)) {
    if (NAME.test(entry)) {
      problems.push(`"${entry}" esta suelta: toda migracion va dentro de la carpeta de su tema`);
      continue;
    }
    if (!topics.includes(entry)) {
      problems.push(`el tema "${entry}" no esta registrado en MIGRATION_TOPICS (src/database/migration-layout.ts)`);
      continue;
    }
    for (const name of dirsIn(join(srcDir, entry))) {
      const match = NAME.exec(name);
      const dir = join(srcDir, entry, name);
      if (!match) problems.push(`${entry}/${name}: el nombre debe ser <AAAAMMDDHHMMSS>_<nombre_en_snake_case>`);
      else if (!existsSync(join(dir, 'migration.sql'))) problems.push(`${entry}/${name}: falta migration.sql`);
      else found.push({ topic: entry, name, timestamp: match[1], dir });
    }
  }

  const byTimestamp = new Map<string, TopicMigration>();
  for (const migration of found) {
    const other = byTimestamp.get(migration.timestamp);
    if (other) problems.push(`${other.topic}/${other.name} y ${migration.topic}/${migration.name} tienen la misma fecha-hora`);
    else byTimestamp.set(migration.timestamp, migration);
  }

  if (problems.length) throw new Error(`Migraciones con problemas:\n- ${problems.join('\n- ')}`);
  return found.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

/** Rehace la carpeta plana que lee Prisma a partir de migrations-src. */
export function assembleMigrations(srcDir: string, outDir: string, topics: readonly string[] = MIGRATION_TOPICS): TopicMigration[] {
  const migrations = collectMigrations(srcDir, topics);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  if (existsSync(join(srcDir, LOCK_FILE))) cpSync(join(srcDir, LOCK_FILE), join(outDir, LOCK_FILE));
  for (const migration of migrations) cpSync(migration.dir, join(outDir, migration.name), { recursive: true });
  return migrations;
}

/** Despues de `prisma migrate dev --create-only`: mueve las carpetas nuevas de la salida al tema indicado. */
export function adoptNewMigrations(srcDir: string, outDir: string, topic: string, known: TopicMigration[]): string[] {
  const names = new Set(known.map((migration) => migration.name));
  const created = dirsIn(outDir).filter((name) => NAME.test(name) && !names.has(name));
  mkdirSync(join(srcDir, topic), { recursive: true });
  for (const name of created) renameSync(join(outDir, name), join(srcDir, topic, name));
  if (existsSync(join(outDir, LOCK_FILE)) && !existsSync(join(srcDir, LOCK_FILE))) cpSync(join(outDir, LOCK_FILE), join(srcDir, LOCK_FILE));
  return created;
}

/** Checksum igual al que guarda Prisma en _prisma_migrations (SHA-256 del migration.sql). */
export const migrationChecksum = (sql: string) => createHash('sha256').update(sql).digest('hex');

/** Migraciones ya aplicadas cuyo archivo cambio despues: nunca se edita una migracion aplicada. */
export function modifiedAfterApplied(migrations: TopicMigration[], applied: { migration_name: string; checksum: string }[]): string[] {
  const byName = new Map(migrations.map((migration) => [migration.name, migration]));
  return applied
    .filter((row) => {
      const local = byName.get(row.migration_name);
      return local && migrationChecksum(readFileSync(join(local.dir, 'migration.sql'), 'utf8')) !== row.checksum;
    })
    .map((row) => `${byName.get(row.migration_name)?.topic}/${row.migration_name}`);
}
