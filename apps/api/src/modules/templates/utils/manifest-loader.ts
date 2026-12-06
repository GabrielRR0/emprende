import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Busca `templates/<categoria>/<id>/manifest.(ts|js)` y devuelve lo que exporta cada uno (default o `manifest`).
 * Las carpetas que empiezan con "_" (`_compartido/base`, `_compartido/ui`, `_categories`...) no son plantillas. No valida: eso lo hace el sync.
 */
export function loadManifests(root: string): unknown[] {
  if (!existsSync(root)) return [];
  const dirs = (path: string) => readdirSync(path).filter((name) => !name.startsWith('_') && !name.startsWith('.') && statSync(join(path, name)).isDirectory());
  const found: unknown[] = [];
  for (const category of dirs(root)) {
    for (const id of dirs(join(root, category))) {
      const file = ['manifest.ts', 'manifest.js'].map((name) => join(root, category, id, name)).find(existsSync);
      if (!file) continue;
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const loaded = require(file) as { default?: unknown; manifest?: unknown };
      found.push(loaded.default ?? loaded.manifest);
    }
  }
  return found;
}
