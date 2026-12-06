/**
 * pnpm templates            galeria de todas las plantillas con sus fixtures
 * pnpm template:dev <id>    una plantilla con recarga en vivo (--lang en para abrirla en ingles)
 * Levanta apps/sites en modo vista previa (SITES_PREVIEW=1) y muestra la direccion a abrir.
 */
import { spawn } from 'node:child_process';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { templateDirs } from './check.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const id = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--lang');
const lang = args.includes('--lang') ? args[args.indexOf('--lang') + 1] : 'es';

if (id && !templateDirs(ROOT).some((dir) => dir.split(sep).pop() === id)) {
  const ids = templateDirs(ROOT).map((dir) => dir.split(sep).pop());
  console.error(`[template:dev] no existe la plantilla "${id}". Hay: ${ids.join(', ')}`);
  process.exit(1);
}
if (lang !== 'es' && lang !== 'en') {
  console.error('[template:dev] --lang es o --lang en');
  process.exit(1);
}

const url = id ? `http://localhost:4321/preview/${id}${lang === 'en' ? '/en' : ''}` : 'http://localhost:4321/preview';
console.log(`\nAbre ${url}  (Ctrl+C para salir)\n`);
const child = spawn('pnpm', ['--filter', '@app/sites', 'dev'], { stdio: 'inherit', shell: true, env: { ...process.env, SITES_PREVIEW: '1' } });
child.on('exit', (code) => process.exit(code ?? 0));
