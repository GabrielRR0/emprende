/**
 * pnpm template:check [id] — revisa las plantillas antes de aceptar un PR. Una plantilla es codigo de terceros: aqui se
 * rechaza todo lo que pueda romper la seguridad, el rendimiento o la estructura comun. Ver README.md, "Reglas".
 *   node scripts/check.mjs                  todas
 *   node scripts/check.mjs servicios-claro  una
 *   node scripts/check.mjs --root <dir>     otra carpeta de plantillas (lo usan los tests)
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { manifestProblems, sectionContentProblems, TEMPLATE_CATEGORIES } = require('@app/shared');

export const LIMITS = { lines: 150, pageLines: 40, cssBytes: 40_000 };
const REQUIRED_FILES = ['manifest.ts', 'layout/Layout.astro', 'theme.css', 'i18n/es.json', 'i18n/en.json', 'fixtures/demo.json', 'README.md'];
const CODE = new Set(['.astro', '.ts', '.vue', '.css']);
const ALLOWED_EXT = new Set([...CODE, '.json', '.md', '.webp']);
// Las islas de la tienda vienen solo de store-kit/vue (el carrito y el cliente del API no se importan desde una plantilla).
const ALLOWED_PACKAGES = new Set(['@app/shared', '@app/store-kit/vue', 'astro', 'vue']);

/**
 * Patrones que una plantilla no puede usar (en _compartido/ui si, porque ahi vive la version segura). Las etiquetas HTML van en
 * minuscula a proposito: <Link> o <Image> son los componentes seguros de _compartido/ui.
 */
const FORBIDDEN = [
  [/set:html/, 'set:html: el texto del cliente se pinta con _compartido/ui/RichText'],
  [/v-html/, 'v-html: el texto del cliente se pinta con _compartido/ui/RichText'],
  [/\b(innerHTML|outerHTML|insertAdjacentHTML)\b/, 'HTML armado a mano (innerHTML y similares)'],
  [/\beval\s*\(|\bnew\s+Function\s*\(/, 'eval / new Function'],
  [/is:inline/, 'is:inline: scripts y estilos sin procesar no pasan el CSP'],
  [/<script\b/, '<script> propio: sin JavaScript en las plantillas de sitio (las islas llegan con store-kit)'],
  [/<iframe\b/, '<iframe>: el mapa llega con _compartido/ui (map-kit)'],
  [/<img\b/, '<img>: usa _compartido/ui/Image'],
  [/<a\b/, '<a>: usa _compartido/ui/Link o _compartido/ui/Button'],
  [/<link\b|<meta\b/, '<link>/<meta>: el <head> lo arma _compartido/ui/Document'],
  [/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/, 'llamadas de red: la plantilla solo recibe SiteData'],
  [/import\.meta\.env|process\.env/, 'variables de entorno: la plantilla no lee el entorno'],
  [/localStorage|sessionStorage|document\.cookie|indexedDB/, 'almacenamiento del navegador'],
  [/https?:\/\//i, 'URL absoluta escrita a mano: los enlaces salen del contenido o de _compartido/ui'],
  [/\sstyle\s*=/, 'atributo style: el CSP no permite estilos en linea (usa clases)'],
  [/\son[a-z]+\s*=\s*["'{]/i, 'manejador on*= en el HTML'],
  [/client:only/, 'client:only: las islas se hidratan con client:visible o client:idle'],
  [/@import|(^|[^\w$])url\(/, '@import / url(): sin recursos externos en el CSS'],
  [/:root\b|(^|[\s,}])(html|body)\s*[{,]/m, ':root, html o body: los estilos de la plantilla van dentro de .tpl-<id>'],
];

/** Quita comentarios (/* *\/, // y <!-- -->) para no reclamar por un patron dentro de una explicacion. */
const stripComments = (code) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

const readJson = (file, problems, label) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    problems.push(`${label}: JSON invalido (${error.message})`);
    return null;
  }
};

const dictKeys = (dict, prefix = '') =>
  Object.entries(dict ?? {}).flatMap(([key, value]) => (typeof value === 'string' ? [`${prefix}${key}`] : typeof value === 'object' && value ? dictKeys(value, `${prefix}${key}.`) : []));

const sameKeys = (a, b) => {
  const ka = new Set(dictKeys(a));
  const kb = new Set(dictKeys(b));
  return { onlyA: [...ka].filter((k) => !kb.has(k)), onlyB: [...kb].filter((k) => !ka.has(k)) };
};

/** Quita las expresiones {...} de un trozo de markup (respetando llaves anidadas y strings). */
function stripExpressions(markup) {
  let out = '';
  let depth = 0;
  let quote = null;
  for (let i = 0; i < markup.length; i++) {
    const ch = markup[i];
    if (depth > 0) {
      if (quote) {
        if (ch === '\\') i++;
        else if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'" || ch === '`') quote = ch;
      else if (ch === '{') depth++;
      else if (ch === '}') depth--;
      continue;
    }
    if (ch === '{') depth = 1;
    else out += ch;
  }
  return out;
}

/** Texto visible escrito directo en el markup de un .astro (todo texto debe salir de t() o del contenido). */
export function hardcodedText(source) {
  const markup = source.replace(/^---[\s\S]*?\n---/, '').replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  const plain = stripExpressions(markup);
  const found = [];
  for (const m of plain.matchAll(/\s(alt|title|aria-label|placeholder|content|label)\s*=\s*"([^"]*)"/g)) {
    if (/\p{L}{2,}/u.test(m[2])) found.push(`${m[1]}="${m[2]}"`);
  }
  const text = plain.replace(/<[^>]*>/g, ' ');
  for (const m of text.matchAll(/[^\s<>]*\p{L}{2,}[^<>\n]*/gu)) found.push(m[0].trim().slice(0, 60));
  return found;
}

/** Imports de un archivo de codigo (frontmatter de .astro, .ts, .vue y @import de CSS ya se rechaza aparte). */
const importsOf = (code) => [...code.matchAll(/(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1] ?? m[2]);

function importProblems(file, code, ctx) {
  const problems = [];
  const fromSection = relative(ctx.dir, file).split(sep);
  const ownSection = fromSection[0] === 'sections' ? fromSection[1] : null;
  for (const spec of importsOf(code)) {
    if (!spec.startsWith('.')) {
      if (!ALLOWED_PACKAGES.has(spec)) problems.push(`import no permitido: "${spec}" (solo @app/shared, @app/store-kit/vue, astro, vue, _compartido/ui, _compartido/textos y archivos de la propia plantilla)`);
      continue;
    }
    const target = resolve(dirname(file), spec);
    const inside = (folder) => target === folder || target.startsWith(folder + sep);
    if (inside(join(ctx.root, '_compartido/ui')) || inside(join(ctx.root, '_compartido/textos'))) continue;
    if (!inside(ctx.dir)) {
      problems.push(`import fuera de la plantilla: "${spec}"`);
      continue;
    }
    const parts = relative(ctx.dir, target).split(sep);
    if (parts[0] !== 'sections' || parts.length < 2) continue;
    if (ownSection && parts[1] !== ownSection) problems.push(`la seccion "${ownSection}" importa a la seccion "${parts[1]}": comparten solo lo que esta en _compartido/ui`);
    else if (!ownSection && parts.length > 2 && !/^index(\.ts)?$/.test(parts[2])) problems.push(`"${spec}": una seccion se importa solo por su index.ts`);
  }
  return problems;
}

async function loadManifest(file, problems) {
  try {
    const mod = await import(`${pathToFileURL(file).href}?t=${Date.now()}`);
    return mod.default ?? mod.manifest;
  } catch (error) {
    problems.push(`manifest.ts no se pudo cargar: ${error.message.split('\n')[0]}`);
    return null;
  }
}

function fixtureProblems(manifest, fixture) {
  if (!fixture || typeof fixture !== 'object') return ['fixtures/demo.json: debe ser un objeto'];
  const problems = [];
  const locales = Array.isArray(fixture.locales) ? fixture.locales : [];
  if (!locales.includes('es')) problems.push('fixtures/demo.json: locales debe incluir "es"');
  if (typeof fixture.name !== 'string' || fixture.name === '') problems.push('fixtures/demo.json: falta name');
  for (const page of Array.isArray(fixture.pages) ? fixture.pages : []) {
    const declared = manifest.pages.find((p) => p.key === page.key);
    if (!declared) {
      problems.push(`fixtures/demo.json: la pagina "${page.key}" no esta en el manifiesto`);
      continue;
    }
    for (const section of page.sections ?? []) {
      const spec = declared.sections.find((s) => s.key === section.key);
      if (!spec) problems.push(`fixtures/demo.json: ${page.key}/${section.key} no esta en el manifiesto`);
      else problems.push(...sectionContentProblems(spec.fields, section.content, locales).map((p) => `fixtures/demo.json ${page.key}/${section.key}: ${p}`));
    }
  }
  return problems;
}

/** Revisa una plantilla (<root>/<categoria>/<id>). Devuelve sus problemas (vacio = valida). */
export async function checkTemplate(root, dir, common = null) {
  const problems = [];
  const id = dir.split(sep).pop();
  const category = dir.split(sep).at(-2);
  for (const file of REQUIRED_FILES) if (!existsSync(join(dir, file))) problems.push(`falta ${file}`);
  if (problems.some((p) => p === 'falta manifest.ts')) return problems;

  const manifest = await loadManifest(join(dir, 'manifest.ts'), problems);
  if (!manifest) return problems;
  problems.push(...manifestProblems(manifest));
  if (manifest.id !== id) problems.push(`el id del manifiesto ("${manifest.id}") debe ser el nombre de la carpeta ("${id}")`);
  if (manifest.category !== category) problems.push(`la categoria del manifiesto ("${manifest.category}") debe ser la carpeta padre ("${category}")`);
  if (!Array.isArray(manifest.pages)) return problems;

  // Estructura: una pagina por pagina declarada y una carpeta por seccion usada (ni de mas ni de menos).
  const pageFiles = existsSync(join(dir, 'pages')) ? readdirSync(join(dir, 'pages')) : [];
  const declaredPages = manifest.pages.map((p) => p.key);
  for (const key of declaredPages) if (!pageFiles.includes(`${key}.astro`)) problems.push(`falta pages/${key}.astro`);
  for (const file of pageFiles) if (!declaredPages.includes(file.replace(/\.astro$/, ''))) problems.push(`pages/${file} no esta declarada en el manifiesto`);
  const sectionKeys = new Set(manifest.pages.flatMap((p) => (p.sections ?? []).map((s) => s.key)));
  const sectionDirs = existsSync(join(dir, 'sections')) ? readdirSync(join(dir, 'sections')) : [];
  for (const key of sectionKeys) if (!existsSync(join(dir, 'sections', key, 'index.ts'))) problems.push(`falta sections/${key}/index.ts`);
  for (const folder of sectionDirs) if (!sectionKeys.has(folder)) problems.push(`sections/${folder} no la usa ninguna pagina del manifiesto`);

  // Textos fijos: es y en con las mismas claves; cada t('clave') usada existe.
  const es = readJson(join(dir, 'i18n/es.json'), problems, 'i18n/es.json');
  const en = readJson(join(dir, 'i18n/en.json'), problems, 'i18n/en.json');
  if (es && en) {
    const { onlyA, onlyB } = sameKeys(es, en);
    for (const key of onlyA) problems.push(`i18n/en.json: falta "${key}"`);
    for (const key of onlyB) problems.push(`i18n/es.json: falta "${key}"`);
  }
  const known = new Set([...dictKeys(es ?? {}), ...dictKeys(common ?? {})]);

  const fixture = readJson(join(dir, 'fixtures/demo.json'), problems, 'fixtures/demo.json');
  if (fixture) problems.push(...fixtureProblems(manifest, fixture));

  let cssBytes = 0;
  for (const file of walk(dir)) {
    const rel = relative(dir, file).split(sep).join('/');
    const ext = extname(file);
    if (!ALLOWED_EXT.has(ext)) {
      problems.push(`${rel}: tipo de archivo no permitido`);
      continue;
    }
    if (!CODE.has(ext)) continue;
    const source = readFileSync(file, 'utf8');
    const lines = source.split('\n').length;
    const isManifest = rel === 'manifest.ts';
    const max = rel.startsWith('pages/') ? LIMITS.pageLines : LIMITS.lines;
    if (!isManifest && lines > max) problems.push(`${rel}: ${lines} lineas (maximo ${max}${rel.startsWith('pages/') ? ': una pagina solo compone secciones' : ''})`);
    const code = stripComments(source);
    for (const [pattern, why] of FORBIDDEN) if (pattern.test(code)) problems.push(`${rel}: ${why}`);
    if (/client:load/.test(source) && !/client:load[^\n]*\/\/|\/\/[^\n]*\n[^\n]*client:load/.test(source)) problems.push(`${rel}: client:load necesita un comentario que lo justifique`);
    if (ext !== '.css') problems.push(...importProblems(file, code, { root, dir }).map((p) => `${rel}: ${p}`));
    if (ext === '.astro') for (const text of hardcodedText(source)) problems.push(`${rel}: texto escrito directo "${text}" (usa t('clave') o el contenido del cliente)`);
    for (const m of code.matchAll(/\bt\(\s*['"]([A-Za-z0-9_.-]+)['"]/g)) if (!known.has(m[1])) problems.push(`${rel}: la clave "${m[1]}" no existe en i18n/es.json ni en _compartido/textos`);
    if (ext === '.css') cssBytes += source.length;
    if (ext === '.astro' || ext === '.vue') cssBytes += [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].reduce((n, m) => n + m[1].length, 0);
    if (rel === 'theme.css') {
      for (const m of code.matchAll(/([^{}]+)\{/g)) {
        for (const selector of m[1].split(',').map((s) => s.trim()).filter(Boolean)) {
          if (selector.startsWith('@media') || selector.startsWith('@supports')) continue;
          if (!selector.startsWith(`.tpl-${id}`)) problems.push(`theme.css: "${selector}" debe empezar con .tpl-${id} (todas las plantillas comparten la hoja)`);
        }
      }
    }
  }
  if (cssBytes > LIMITS.cssBytes) problems.push(`CSS propio de ${cssBytes} bytes (maximo ${LIMITS.cssBytes}): apoyate en _compartido/ui y en las variables --tpl-*`);
  return [...new Set(problems)];
}

/** Carpetas de plantillas bajo root (<categoria>/<id>, ignorando las que empiezan con "_" o "."). */
export function templateDirs(root) {
  const dirs = (path) => readdirSync(path).filter((n) => !n.startsWith('_') && !n.startsWith('.') && n !== 'node_modules' && n !== 'scripts' && n !== 'tests' && statSync(join(path, n)).isDirectory());
  return dirs(root).flatMap((category) => dirs(join(root, category)).map((id) => join(root, category, id)));
}

/** Revisa todas las plantillas (o una) bajo root. */
export async function checkAll(root, only = null) {
  const general = [];
  // Diccionario comun: el de root, o el de este paquete si root es otra carpeta (tests).
  const ownCommon = join(root, '_compartido/textos');
  const commonDir = existsSync(ownCommon) ? ownCommon : resolve(dirname(fileURLToPath(import.meta.url)), '../_compartido/textos');
  let common = null;
  if (existsSync(commonDir)) {
    const es = readJson(join(commonDir, 'es.json'), general, '_compartido/textos/es.json');
    const en = readJson(join(commonDir, 'en.json'), general, '_compartido/textos/en.json');
    if (es && en) {
      const { onlyA, onlyB } = sameKeys(es, en);
      for (const key of onlyA) general.push(`_compartido/textos/en.json: falta "${key}"`);
      for (const key of onlyB) general.push(`_compartido/textos/es.json: falta "${key}"`);
    }
    common = es;
  }
  const categories = new Set(Object.keys(TEMPLATE_CATEGORIES));
  const results = [];
  const ids = new Map();
  for (const dir of templateDirs(root)) {
    const id = dir.split(sep).pop();
    const category = dir.split(sep).at(-2);
    if (!categories.has(category)) {
      general.push(`${category}/: no es una categoria (${[...categories].join(', ')})`);
      continue;
    }
    if (ids.has(id)) general.push(`id repetido: ${id} (${ids.get(id)} y ${category})`);
    ids.set(id, category);
    if (only && id !== only) continue;
    results.push({ id, dir, problems: await checkTemplate(root, dir, common) });
  }
  if (only && results.length === 0) general.push(`no existe la plantilla "${only}"`);
  return { general, results };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const rootIndex = args.indexOf('--root');
  const root = rootIndex >= 0 ? resolve(args[rootIndex + 1]) : resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const only = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--root')[0] ?? null;
  const { general, results } = await checkAll(root, only);
  for (const p of general) console.log(`✗ ${p}`);
  for (const { id, problems } of results) {
    console.log(problems.length === 0 ? `✓ ${id}` : `✗ ${id}`);
    for (const p of problems) console.log(`    - ${p}`);
  }
  const failed = general.length + results.filter((r) => r.problems.length > 0).length;
  console.log(failed === 0 ? `\nPlantillas OK (${results.length}).` : `\n${failed} con problemas.`);
  process.exit(failed === 0 ? 0 : 1);
}
