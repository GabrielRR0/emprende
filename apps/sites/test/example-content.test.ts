import type { SiteDataPage } from '@app/shared';
import { getTemplate } from '@app/templates/registry';
import { describe, expect, it } from 'vitest';
import { withExampleContent } from '../src/lib/render-context';

const template = getTemplate('productos-regalos')!;
const page = (hero: Record<string, unknown>): SiteDataPage => ({ key: 'home', sections: [{ key: 'hero', content: hero }] }) as SiteDataPage;

describe('texto de ejemplo en secciones sin escribir', () => {
  it('una seccion vacia usa el texto de ejemplo de la plantilla (el de la vista previa)', () => {
    const content = withExampleContent(page({}), template).sections[0]!.content as { title?: { es?: string } };
    expect(content.title?.es).toBe('Regalos que se sienten, recuerdos que se quedan.');
  });

  it('una seccion con algo guardado no se toca', () => {
    const mine = { title: { es: 'Mi titulo' } };
    expect(withExampleContent(page(mine), template).sections[0]!.content).toEqual(mine);
  });

  it('una pagina que la plantilla no trae de ejemplo queda igual', () => {
    const other = { key: 'otra', sections: [{ key: 'x', content: {} }] } as SiteDataPage;
    expect(withExampleContent(other, template)).toBe(other);
  });
});
