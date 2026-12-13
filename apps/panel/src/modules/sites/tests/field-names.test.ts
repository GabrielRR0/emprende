import { describe, expect, it } from 'vitest';
import type { ScalarField, TemplateManifest } from '@app/shared';
import { i18n } from '@/support/i18n';

type Dict = Record<string, string>;
const content = (locale: string) => i18n.global.getLocaleMessage(locale).content as unknown as { fields: Dict; tips: Dict; examples: Dict };
const [es, en] = [content('es'), content('en')];
const [namesEs, namesEn, tipsEs, tipsEn, exEs, exEn] = [es.fields, en.fields, es.tips, en.tips, es.examples, en.examples];

// Todos los manifiestos de las plantillas: cada campo editable debe tener nombre claro y ayuda en los dos idiomas.
const modules = import.meta.glob('../../../../../../templates/*/*/manifest.ts', { eager: true }) as Record<string, { default: TemplateManifest }>;

const keysOf = (fields: Record<string, ScalarField | { type: 'list'; fields: Record<string, ScalarField> }>, out = new Set<string>()) => {
  for (const [key, spec] of Object.entries(fields)) {
    out.add(key);
    if (spec.type === 'list') keysOf((spec as { fields: Record<string, ScalarField> }).fields, out);
  }
  return out;
};
const used = new Set<string>();
for (const { default: manifest } of Object.values(modules))
  for (const page of manifest.pages) for (const section of page.sections) keysOf(section.fields as never, used);

describe('nombres de los campos de las plantillas', () => {
  it('lee las 6+ plantillas', () => expect(Object.keys(modules).length).toBeGreaterThanOrEqual(6));
  it.each([...used].sort())('el campo «%s» tiene nombre y ayuda en es y en', (key) => {
    for (const dict of [namesEs, namesEn, tipsEs, tipsEn]) expect((dict as Record<string, string>)[key], key).toBeTruthy();
  });
  it('es y en tienen las mismas claves', () => {
    expect(Object.keys(namesEn).sort()).toEqual(Object.keys(namesEs).sort());
    expect(Object.keys(tipsEn).sort()).toEqual(Object.keys(tipsEs).sort());
    expect(Object.keys(exEn).sort()).toEqual(Object.keys(exEs).sort());
  });
  it('un ejemplo nunca es un campo desconocido', () => {
    for (const key of Object.keys(exEs)) expect(namesEs, key).toHaveProperty(key);
  });
});
