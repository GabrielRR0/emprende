import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describeCase } from '@test/support/describe-case';
import {
  adoptNewMigrations,
  assembleMigrations,
  collectMigrations,
  migrationChecksum,
  MIGRATION_TOPICS,
  modifiedAfterApplied,
} from '../migration-layout';

const TOPICS = ['auth', 'plans', 'catalog'];

/** Crea una carpeta temporal con migraciones: { 'plans/20261211090000_crear_planes': 'SQL' }. */
function fixture(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), 'migraciones-'));
  const src = join(root, 'src');
  for (const [path, sql] of Object.entries(files)) {
    mkdirSync(join(src, path), { recursive: true });
    if (sql !== '') writeFileSync(join(src, path, 'migration.sql'), sql);
  }
  mkdirSync(src, { recursive: true });
  return { src, out: join(root, 'out') };
}

const errorOf = (fn: () => unknown) => {
  try {
    fn();
    return '';
  } catch (error) {
    return (error as Error).message;
  }
};

describe('migration-layout', () => {
  describeCase('database', {
    que: 'ordena las migraciones por fecha-hora aunque esten en carpetas de temas distintos',
    espera: 'auth (10), plans (11), catalog (12), plans (20) en ese orden',
    ejecutar: () => {
      const { src } = fixture({
        'plans/20261220100000_limite_zonas': 'B',
        'catalog/20261212000000_crear_productos': 'C',
        'auth/20261210120000_crear_usuarios': 'A',
        'plans/20261211090000_crear_planes': 'P',
      });
      return collectMigrations(src, TOPICS).map((m) => `${m.topic}/${m.timestamp}`);
    },
    verificar: (orden) =>
      expect(orden).toEqual(['auth/20261210120000', 'plans/20261211090000', 'catalog/20261212000000', 'plans/20261220100000']),
  });

  describeCase('database', {
    que: 'rechaza dos migraciones con la misma fecha-hora',
    espera: 'un error que nombra a las dos',
    ejecutar: () =>
      errorOf(() =>
        collectMigrations(fixture({ 'auth/20261210120000_a': 'A', 'plans/20261210120000_b': 'B' }).src, TOPICS),
      ),
    verificar: (mensaje) => expect(mensaje).toContain('misma fecha-hora'),
  });

  describeCase('database', {
    que: 'rechaza un tema sin registrar, una migracion suelta, un nombre invalido y una carpeta sin migration.sql',
    espera: 'un solo error que lista los cuatro problemas',
    ejecutar: () =>
      errorOf(() =>
        collectMigrations(
          fixture({
            'pagos/20261210120000_a': 'A',
            '20261210130000_suelta': 'S',
            'auth/crear-usuarios': 'X',
            'plans/20261210140000_vacia': '',
          }).src,
          TOPICS,
        ),
      ),
    verificar: (mensaje) => {
      expect(mensaje).toContain('"pagos" no esta registrado');
      expect(mensaje).toContain('esta suelta');
      expect(mensaje).toContain('el nombre debe ser');
      expect(mensaje).toContain('falta migration.sql');
    },
  });

  describeCase('database', {
    que: 'arma la carpeta plana que lee Prisma con todas las migraciones y el lock',
    espera: 'migration_lock.toml y una carpeta por migracion, sin carpetas de tema',
    ejecutar: () => {
      const { src, out } = fixture({ 'auth/20261210120000_a': 'A', 'plans/20261211090000_b': 'B' });
      writeFileSync(join(src, 'migration_lock.toml'), 'provider = "postgresql"');
      assembleMigrations(src, out, TOPICS);
      return readdirSync(out).sort();
    },
    verificar: (contenido) => expect(contenido).toEqual(['20261210120000_a', '20261211090000_b', 'migration_lock.toml']),
  });

  describeCase('database', {
    que: 'mueve la migracion que acaba de crear Prisma a la carpeta de su tema',
    espera: 'la nueva queda en plans/ y la ya conocida no se toca',
    ejecutar: () => {
      const { src, out } = fixture({ 'auth/20261210120000_a': 'A' });
      const conocidas = assembleMigrations(src, out, TOPICS);
      mkdirSync(join(out, '20261211090000_crear_planes'));
      writeFileSync(join(out, '20261211090000_crear_planes', 'migration.sql'), 'P');
      const creadas = adoptNewMigrations(src, out, 'plans', conocidas);
      return { creadas, enTema: existsSync(join(src, 'plans', '20261211090000_crear_planes', 'migration.sql')) };
    },
    verificar: ({ creadas, enTema }) => {
      expect(creadas).toEqual(['20261211090000_crear_planes']);
      expect(enTema).toBe(true);
    },
  });

  describeCase('database', {
    que: 'detecta una migracion ya aplicada que fue editada despues',
    espera: 'solo la editada aparece en la lista',
    ejecutar: () => {
      const { src } = fixture({ 'auth/20261210120000_a': 'EDITADA', 'plans/20261211090000_b': 'B' });
      const migraciones = collectMigrations(src, TOPICS);
      return modifiedAfterApplied(migraciones, [
        { migration_name: '20261210120000_a', checksum: migrationChecksum('ORIGINAL') },
        { migration_name: '20261211090000_b', checksum: migrationChecksum('B') },
      ]);
    },
    verificar: (editadas) => expect(editadas).toEqual(['auth/20261210120000_a']),
  });

  describeCase('database', {
    que: 'cada tema registrado tiene su archivo de esquema y cada archivo de esquema tiene su tema',
    espera: 'prisma/schema/<tema>.prisma para cada tema (base.prisma es la configuracion)',
    ejecutar: () => {
      const archivos = readdirSync(join(__dirname, '../../../prisma/schema')).map((f) => f.replace('.prisma', ''));
      return { archivos: archivos.filter((f) => f !== 'base').sort(), temas: [...MIGRATION_TOPICS].sort() };
    },
    verificar: ({ archivos, temas }) => expect(archivos).toEqual(temas),
  });
});
