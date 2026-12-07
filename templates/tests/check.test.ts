import { appendFileSync, cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error: script .mjs sin tipos
import { checkAll } from '../scripts/check.mjs';
// @ts-expect-error: script .mjs sin tipos
import { createTemplate } from '../scripts/new.mjs';

/**
 * Plantillas "maliciosas" o rotas: se copia una plantilla valida a una carpeta temporal, se le mete UNA falta y
 * template:check debe rechazarla nombrando el problema. La copia sin cambios pasa (control).
 */
const PKG = resolve(__dirname, '..');
const ID = 'servicios-claro';

function copy(): { root: string; dir: string } {
  const root = mkdtempSync(join(tmpdir(), 'tpl-check-'));
  const dir = join(root, 'servicios', ID);
  cpSync(join(PKG, 'servicios', ID), dir, { recursive: true });
  return { root, dir };
}
const edit = (file: string, change: (source: string) => string) => writeFileSync(file, change(readFileSync(file, 'utf8')));
const problemsOf = async (root: string): Promise<string[]> => {
  const { general, results } = await checkAll(root);
  return [...general, ...results.flatMap((r: { problems: string[] }) => r.problems)];
};

describe('template:check', () => {
  it('las plantillas del repositorio pasan', async () => {
    const { general, results } = await checkAll(PKG);
    expect(general).toEqual([]);
    expect(results.filter((r: { problems: string[] }) => r.problems.length > 0)).toEqual([]);
    expect(results).toHaveLength(13);
  });

  it('una copia sin cambios pasa (control de las pruebas de abajo)', async () => {
    expect(await problemsOf(copy().root)).toEqual([]);
  });

  it('theme.css acepta un @media (claro/oscuro) si sus selectores llevan el prefijo de la plantilla', async () => {
    const { root, dir } = copy();
    appendFileSync(join(dir, 'theme.css'), '\n@media (prefers-color-scheme: dark) { .tpl-servicios-claro { color-scheme: dark; } }\n');
    expect(await problemsOf(root)).toEqual([]);
  });

  const HERO = join('sections', 'hero', 'Hero.astro');
  const cases: Array<[string, (dir: string) => void, RegExp]> = [
    ['set:html', (d) => edit(join(d, HERO), (s) => s.replace('<HeroBlock', '<div set:html={content.title} />\n<HeroBlock')), /set:html/],
    ['script externo', (d) => edit(join(d, 'layout/Layout.astro'), (s) => s.replace('</Document>', '<script src="https://evil.example/x.js"></script>\n</Document>')), /<script> propio/],
    ['fetch', (d) => edit(join(d, HERO), (s) => s.replace("const t =", "await fetch('/api/x');\nconst t =")), /llamadas de red/],
    ['import del carrito de store-kit (solo se permiten sus islas en @app/store-kit/vue)', (d) => edit(join(d, HERO), (s) => s.replace('type Props', "import { cartFor } from '@app/store-kit';\ntype Props")), /import no permitido: "@app\/store-kit"/],
    ['una isla de store-kit con client:only', (d) => edit(join(d, HERO), (s) => s.replace('type Props', "import { CartView } from '@app/store-kit/vue';\ntype Props").concat('\n<CartView client:only="vue" />\n')), /client:only/],
    ['import de un paquete no permitido', (d) => edit(join(d, HERO), (s) => s.replace("type Props", "import _ from 'lodash';\ntype Props")), /import no permitido: "lodash"/],
    ['import fuera de la plantilla', (d) => edit(join(d, HERO), (s) => s.replace("type Props", "import x from '../../../otra/x';\ntype Props")), /fuera de la plantilla/],
    ['archivo de 400 lineas', (d) => appendFileSync(join(d, HERO), '\n'.repeat(400)), /lineas \(maximo 150\)/],
    ['una seccion importa a otra', (d) => edit(join(d, HERO), (s) => s.replace("type Props", "import { Cta } from '../cta';\ntype Props")), /importa a la seccion "cta"/],
    ['pagina que importa el interior de una seccion', (d) => edit(join(d, 'pages/home.astro'), (s) => s.replace("import { Hero } from '../sections/hero';", "import Hero from '../sections/hero/Hero.astro';")), /solo por su index\.ts/],
    ['texto escrito directo', (d) => edit(join(d, 'layout/Footer.astro'), (s) => s.replace('<PoweredBy', '<p>Hecho a mano</p>\n    <PoweredBy')), /texto escrito directo "Hecho a mano"/],
    ['alt escrito directo', (d) => edit(join(d, 'layout/Footer.astro'), (s) => s.replace('<PoweredBy', '<span title="Hola"></span>\n    <PoweredBy')), /title="Hola"/],
    ['<a> e <img> directos', (d) => edit(join(d, 'layout/Footer.astro'), (s) => s.replace('<PoweredBy', '<a href={site.name}><img src={site.name} /></a>\n    <PoweredBy')), /<a>: usa _compartido\/ui\/Link[\s\S]*|<img>/],
    ['atributo style', (d) => edit(join(d, 'layout/Footer.astro'), (s) => s.replace('<footer class="tpl-footer">', '<footer class="tpl-footer" style={{ color: "red" }}>')), /atributo style/],
    ['manejador onclick', (d) => edit(join(d, 'layout/Footer.astro'), (s) => s.replace('<footer class="tpl-footer">', '<footer class="tpl-footer" onclick="x()">')), /manejador on\*=/],
    ['CSS fuera de .tpl-<id>', (d) => appendFileSync(join(d, 'theme.css'), '\nbody { display: none; }\n'), /:root, html o body|debe empezar con \.tpl-servicios-claro/],
    ['CSS suelto dentro de un @media', (d) => appendFileSync(join(d, 'theme.css'), '\n@media (min-width: 1px) { body { display: none; } }\n'), /:root, html o body|debe empezar con \.tpl-servicios-claro/],
    ['CSS con un selector ajeno dentro de un @media', (d) => appendFileSync(join(d, 'theme.css'), '\n@media (min-width: 1px) { .otra-clase { display: none; } }\n'), /".otra-clase" debe empezar con \.tpl-servicios-claro/],
    ['CSS que carga algo de afuera', (d) => appendFileSync(join(d, 'theme.css'), "\n.tpl-servicios-claro { background: url('//evil.example/x.png'); }\n"), /@import \/ url\(\)/],
    ['clave i18n solo en espanol', (d) => edit(join(d, 'i18n/es.json'), (s) => s.replace('"footer": {', '"extra": { "x": "y" },\n  "footer": {')), /i18n\/en\.json: falta "extra\.x"/],
    ['t() con una clave que no existe', (d) => edit(join(d, 'layout/Footer.astro'), (s) => s.replace("ctx.t('footer.rights')", "ctx.t('footer.noExiste')")), /"footer\.noExiste" no existe/],
    ['client:load sin justificar', (d) => edit(join(d, 'layout/Footer.astro'), (s) => s.replace('<PoweredBy site={site} ctx={ctx} />', '<PoweredBy client:load site={site} ctx={ctx} />')), /client:load necesita un comentario/],
    ['archivo .js suelto', (d) => writeFileSync(join(d, 'sections/hero/extra.js'), 'export default 1;\n'), /tipo de archivo no permitido/],
    ['falta una pagina obligatoria de la categoria', (d) => edit(join(d, 'manifest.ts'), (s) => s.replace("key: 'servicios',", "key: 'servicioss',")), /falta la pagina obligatoria "servicios"/],
    ['categoria del manifiesto distinta de la carpeta', (d) => edit(join(d, 'manifest.ts'), (s) => s.replace("category: 'servicios'", "category: 'local'")), /debe ser la carpeta padre/],
    ['fixture con un enlace javascript:', (d) => edit(join(d, 'fixtures/demo.json'), (s) => s.replace('"ctaLabel"', '"ctaUrl": "javascript:alert(1)",\n          "ctaLabel"')), /solo enlaces https:, mailto: o tel:/],
    ['pagina sin declarar en el manifiesto', (d) => writeFileSync(join(d, 'pages/extra.astro'), '---\n---\n'), /pages\/extra\.astro no esta declarada/],
  ];

  it.each(cases)('rechaza: %s', async (_name, inject, expected) => {
    const { root, dir } = copy();
    inject(dir);
    const problems = await problemsOf(root);
    expect(problems.join('\n')).toMatch(expected);
  });

  it('template:new crea una plantilla que pasa el check sin tocarla (en cada categoria de sitio)', async () => {
    const root = mkdtempSync(join(tmpdir(), 'tpl-new-'));
    for (const category of ['servicios', 'productos', 'portafolio', 'local']) createTemplate(root, category, `${category}-nueva`);
    const { general, results } = await checkAll(root);
    expect(general).toEqual([]);
    expect(results.map((r: { id: string; problems: string[] }) => [r.id, r.problems])).toEqual(
      ['local-nueva', 'portafolio-nueva', 'productos-nueva', 'servicios-nueva'].map((id) => [id, []]).sort(),
    );
  });

  it('template:new no pisa una plantilla existente ni acepta ids o categorias invalidas', () => {
    const root = mkdtempSync(join(tmpdir(), 'tpl-new-'));
    createTemplate(root, 'local', 'mi-local');
    expect(() => createTemplate(root, 'servicios', 'mi-local')).toThrow('ya existe');
    expect(() => createTemplate(root, 'local', 'Mi_Local')).toThrow('id invalido');
    expect(() => createTemplate(root, 'blog', 'x-blog')).toThrow('no es una categoria');
  });
});
