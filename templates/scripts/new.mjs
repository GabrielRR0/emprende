/**
 * pnpm template:new <categoria> <id> — crea una plantilla desde _compartido/base con la estructura obligatoria y las paginas que
 * exige su categoria. La plantilla nueva pasa template:check sin tocarla; despues se cambia a gusto.
 *   node scripts/new.mjs servicios servicios-mia [--root <dir>]
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { TEMPLATE_CATEGORIES } = require('@app/shared');

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = resolve(HERE, '../_compartido/base');
const ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

const HERO = {
  key: 'hero',
  label: { es: 'Portada', en: 'Hero' },
  fields: {
    title: { type: 'text', max: 90, required: true },
    subtitle: { type: 'text', max: 220 },
    ctaLabel: { type: 'text', max: 40 },
    ctaUrl: { type: 'url' },
    image: { type: 'image' },
  },
};
const TEXTO = {
  key: 'texto',
  label: { es: 'Texto', en: 'Text' },
  fields: { title: { type: 'text', max: 80 }, body: { type: 'richtext', max: 3000 }, image: { type: 'image' } },
};

const pascal = (key) => key.split('-').map((part) => part[0].toUpperCase() + part.slice(1)).join('');

function pageFile(pageKey, sections) {
  const imports = sections.map((s) => `import { ${pascal(s.key)} } from '../sections/${s.key}';`).join('\n');
  const uses = sections.map((s) => `  <${pascal(s.key)} content={section('${s.key}')} ctx={ctx} site={site} />`).join('\n');
  return `---
// Pagina "${pageKey}": solo compone secciones (el markup vive en sections/ y en _compartido/ui).
import { sectionReader, type TemplatePageProps } from '../../../_compartido/ui';
import Layout from '../layout/Layout.astro';
${imports}

type Props = TemplatePageProps;
const { site, page, ctx } = Astro.props;
const section = sectionReader(page);
---
<Layout site={site} page={page} ctx={ctx}>
${uses}
</Layout>
`;
}

const copyWithPlaceholders = (from, to, vars) => {
  for (const name of readdirSync(from)) {
    if (name === 'README.base.md') continue;
    const src = join(from, name);
    const dest = join(to, name);
    if (statSync(src).isDirectory()) {
      mkdirSync(dest, { recursive: true });
      copyWithPlaceholders(src, dest, vars);
    } else {
      writeFileSync(dest, readFileSync(src, 'utf8').replaceAll('__ID__', vars.id).replaceAll('__CATEGORY__', vars.category));
    }
  }
};

/** Crea la plantilla y devuelve su carpeta. Lanza un Error con el motivo si no se puede. */
export function createTemplate(root, category, id) {
  if (!Object.hasOwn(TEMPLATE_CATEGORIES, category)) throw new Error(`"${category}" no es una categoria (${Object.keys(TEMPLATE_CATEGORIES).join(', ')})`);
  if (!ID.test(id) || id.length > 60) throw new Error(`id invalido "${id}": minusculas, numeros y guiones (hasta 60)`);
  for (const cat of Object.keys(TEMPLATE_CATEGORIES)) {
    if (existsSync(join(root, cat, id))) throw new Error(`ya existe una plantilla "${id}" (${cat}/${id})`);
  }
  const dir = join(root, category, id);
  mkdirSync(join(dir, 'pages'), { recursive: true });
  mkdirSync(join(dir, 'fixtures'), { recursive: true });
  copyWithPlaceholders(BASE, dir, { id, category });

  const pages = TEMPLATE_CATEGORIES[category].requiredPages.map((key) => ({ key, sections: key === 'home' ? [HERO, TEXTO] : [TEXTO] }));
  const manifest = {
    id,
    category,
    kind: TEMPLATE_CATEGORIES[category].kind,
    name: { es: pascal(id).replace(/([a-z])([A-Z])/g, '$1 $2'), en: pascal(id).replace(/([a-z])([A-Z])/g, '$1 $2') },
    description: { es: 'Describe para quien es esta plantilla.', en: 'Describe who this template is for.' },
    minPlan: null,
    pages,
  };
  writeFileSync(
    join(dir, 'manifest.ts'),
    `import type { TemplateManifest } from '@app/shared';\n\n/** Manifiesto de "${id}" (categoria ${category}). Ver README.md del paquete, "Manifiesto". */\nconst manifest: TemplateManifest = ${JSON.stringify(manifest, null, 2)};\n\nexport default manifest;\n`,
  );
  for (const page of pages) writeFileSync(join(dir, 'pages', `${page.key}.astro`), pageFile(page.key, page.sections));
  const fixture = {
    name: 'Mi emprendimiento',
    locales: ['es', 'en'],
    theme: { primary: '#1f6feb', accent: '#f59e0b', font: 'system' },
    badge: true,
    pages: pages.map((page) => ({
      key: page.key,
      sections: page.sections.map((s) => ({
        key: s.key,
        content: s.key === 'hero' ? { title: { es: 'Título de portada', en: 'Hero title' } } : { title: { es: 'Un título', en: 'A title' }, body: { es: 'Texto de **ejemplo**.', en: 'Sample **text**.' } },
      })),
    })),
  };
  writeFileSync(join(dir, 'fixtures', 'demo.json'), `${JSON.stringify(fixture, null, 2)}\n`);
  return dir;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const rootIndex = args.indexOf('--root');
  const root = rootIndex >= 0 ? resolve(args[rootIndex + 1]) : resolve(HERE, '..');
  const [category, id] = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--root');
  if (!category || !id) {
    console.error('Uso: pnpm template:new <categoria> <id>   (ej.: pnpm template:new servicios servicios-mia)');
    process.exit(1);
  }
  try {
    const dir = createTemplate(root, category, id);
    console.log(`Plantilla creada en ${dir}\nSiguiente: pnpm template:dev ${id}   y   pnpm template:check ${id}`);
  } catch (error) {
    console.error(`[template:new] ${error.message}`);
    process.exit(1);
  }
}
