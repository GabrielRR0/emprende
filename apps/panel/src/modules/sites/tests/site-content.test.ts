import type { FieldSpec } from '@app/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSiteContent } from '../composables/useSiteContent';
import { contentService, type SiteContent } from '../services/content.service';
import { cleanContent, missingRequired } from '../utils/section-content';

vi.mock('../services/content.service', () => ({ contentService: { read: vi.fn(), images: vi.fn(), saveSection: vi.fn(), setPageEnabled: vi.fn(), upload: vi.fn() } }));
vi.mock('../services/sites.service', () => ({ sitesService: { get: vi.fn().mockResolvedValue(null) } }));
const service = vi.mocked(contentService);
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => {
    resolve = ok;
  });
  return { promise, resolve };
};

const fields: Record<string, FieldSpec> = {
  title: { type: 'text', max: 90, required: true },
  subtitle: { type: 'text', max: 200 },
  items: { type: 'list', max: 4, fields: { name: { type: 'text', max: 40, required: true }, url: { type: 'url' } } },
};
const content = (hero: Record<string, unknown> = {}): SiteContent => ({
  siteId: 's1',
  templateId: 'a',
  locales: ['es', 'en'],
  pageLimit: null,
  pages: [{ key: 'home', required: true, enabled: true, sections: [{ key: 'hero', label: { es: 'Portada' }, fields, content: hero, updatedAt: null }] }],
});

beforeEach(() => {
  vi.clearAllMocks();
  service.images.mockResolvedValue([]);
});

describe('limpiar lo que se guarda', () => {
  it('quita textos en blanco, filas vacias y deja solo el espanol si el ingles esta vacio', () => {
    const clean = cleanContent(fields, {
      title: { es: '  Hola ', en: '   ' },
      subtitle: { es: '', en: '' },
      items: [{ name: { es: '' } }, { name: { es: 'Uno' }, url: '' }],
      basura: 'x',
    });
    expect(clean).toEqual({ title: { es: 'Hola' }, items: [{ name: { es: 'Uno' } }] });
  });

  it('avisa el campo obligatorio de una fila a medias, pero no pide nada si la seccion esta vacia', () => {
    expect(missingRequired(fields, cleanContent(fields, {}))).toEqual([]);
    expect(missingRequired(fields, cleanContent(fields, { title: { es: 'Hola' }, items: [{ url: 'https://a.cl' }] }))).toEqual(['items.1.name']);
    expect(missingRequired(fields, cleanContent(fields, { subtitle: { es: 'x' } }))).toEqual(['title']);
  });
});

describe('sitio solo en espanol', () => {
  it('el ingles que quedo de antes no se manda al guardar (el API lo rechazaria)', () => {
    const draft = { title: { es: 'Hola', en: 'Hello' }, items: [{ name: { es: 'Uno', en: 'One' } }] };
    expect(cleanContent(fields, draft, ['es'])).toEqual({ title: { es: 'Hola' }, items: [{ name: { es: 'Uno' } }] });
    expect(cleanContent(fields, draft, ['es', 'en'])).toEqual(draft);
  });

  it('con un sitio solo en espanol, guardar no manda el ingles viejo', async () => {
    service.read.mockResolvedValue({ ...content({ title: { es: 'Hola', en: 'Hello' } }), locales: ['es'] });
    const view = useSiteContent('s1');
    await view.load();
    expect(view.dirty('home', 'hero')).toBe(false);
    view.drafts['home/hero'] = { title: { es: 'Hola 2', en: 'Hello' } };
    service.saveSection.mockResolvedValue({ pageKey: 'home', key: 'hero', content: { title: { es: 'Hola 2' } }, updatedAt: '', version: 2 });
    await view.save('home', 'hero');
    expect(service.saveSection).toHaveBeenCalledWith('s1', 'home', 'hero', { title: { es: 'Hola 2' } });
  });
});

describe('editar los textos del sitio', () => {
  it('guarda solo el contenido limpio y deja la seccion sin cambios pendientes', async () => {
    service.read.mockResolvedValue(content());
    const view = useSiteContent('s1');
    await view.load();
    view.drafts['home/hero'] = { title: { es: ' Hola ' }, subtitle: { es: '' } };
    expect(view.dirty('home', 'hero')).toBe(true);
    service.saveSection.mockResolvedValue({ pageKey: 'home', key: 'hero', content: { title: { es: 'Hola' } }, updatedAt: '', version: 2 });
    await view.save('home', 'hero');
    expect(service.saveSection).toHaveBeenCalledWith('s1', 'home', 'hero', { title: { es: 'Hola' } });
    expect(view.dirty('home', 'hero')).toBe(false);
    expect(view.savedKey.value).toBe('home/hero');
  });

  it('un doble clic en Guardar manda UNA sola peticion', async () => {
    service.read.mockResolvedValue(content());
    const view = useSiteContent('s1');
    await view.load();
    view.drafts['home/hero'] = { title: { es: 'Hola' } };
    const pending = deferred<never>();
    service.saveSection.mockReturnValue(pending.promise);
    void view.save('home', 'hero');
    void view.save('home', 'hero');
    expect(service.saveSection).toHaveBeenCalledTimes(1);
    expect(view.saving.value).toBe('home/hero');
  });

  it('si falta un campo obligatorio no llama al API y libera el candado', async () => {
    service.read.mockResolvedValue(content());
    const view = useSiteContent('s1');
    await view.load();
    view.drafts['home/hero'] = { subtitle: { es: 'solo subtitulo' } };
    await view.save('home', 'hero');
    expect(service.saveSection).not.toHaveBeenCalled();
    expect(view.sectionErrors['home/hero']).toBe('missing:title');
    expect(view.saving.value).toBeNull();
  });

  it('si el API rechaza el guardado, el borrador sigue ahi (no se pierde lo escrito) y se avisa', async () => {
    service.read.mockResolvedValue(content());
    const view = useSiteContent('s1');
    await view.load();
    view.drafts['home/hero'] = { title: { es: 'Hola' } };
    service.saveSection.mockRejectedValue(new Error('boom'));
    await view.save('home', 'hero');
    expect(view.dirty('home', 'hero')).toBe(true);
    expect(view.sectionErrors['home/hero']).not.toBe('');
    expect(view.saving.value).toBeNull();
  });

  it('recargar no pisa lo que la persona escribio y aun no guardo', async () => {
    service.read.mockResolvedValue(content({ title: { es: 'Viejo' } }));
    const view = useSiteContent('s1');
    await view.load();
    view.drafts['home/hero'] = { title: { es: 'Mi cambio' } };
    service.read.mockResolvedValue(content({ title: { es: 'Del servidor' } }));
    await view.load();
    expect(view.drafts['home/hero']).toEqual({ title: { es: 'Mi cambio' } });
  });

  it('la respuesta tardia de una carga vieja no pisa a la nueva', async () => {
    const first = deferred<SiteContent>();
    service.read.mockReturnValueOnce(first.promise).mockResolvedValueOnce(content({ title: { es: 'Nuevo' } }));
    const view = useSiteContent('s1');
    const slow = view.load();
    await view.load();
    first.resolve(content({ title: { es: 'Viejo' } }));
    await slow;
    expect(view.drafts['home/hero']).toEqual({ title: { es: 'Nuevo' } });
  });
});
