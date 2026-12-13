import type { FieldSpec, Locale, SiteData } from '@app/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';
import { PREVIEW_DELAY_MS, useLivePreview } from '../composables/useLivePreview';
import type { SiteContent } from '../services/content.service';
import type { Site } from '../services/sites.service';
import { buildSiteData } from '../utils/site-data';

vi.mock('@/config/env', () => ({ env: { sitesBaseUrl: 'http://sites.test', templatePreview: true } }));

const fields: Record<string, FieldSpec> = { title: { type: 'text', max: 90, required: true }, subtitle: { type: 'text', max: 200 } };
const site = { id: 's1', slug: 'mi-sitio', name: 'Mi sitio', category: 'productos', templateId: 'productos-regalos', theme: { primary: '#1f6feb', accent: '#f59e0b', font: 'system' }, locales: ['es'], currency: 'CLP', url: 'http://x.test/s/mi-sitio/', version: 4, publishedAt: null } as unknown as Site;
const content = (): SiteContent => ({
  siteId: 's1',
  templateId: 'productos-regalos',
  locales: ['es'],
  pageLimit: null,
  pages: [
    { key: 'home', required: true, enabled: true, sections: [{ key: 'hero', label: { es: 'Portada' }, fields, content: { title: { es: 'Guardado' } }, updatedAt: null }] },
    { key: 'about', required: false, enabled: false, sections: [{ key: 'story', label: { es: 'Historia' }, fields, content: {}, updatedAt: null }] },
  ],
});
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => {
    resolve = ok;
  });
  return { promise, resolve };
};

describe('sitio para la vista previa real', () => {
  it('usa el borrador (aunque no este guardado), deja solo paginas activas y contenido limpio, sin tienda', () => {
    const data = buildSiteData(site, content(), { 'home/hero': { title: { es: ' Mi borrador ' }, subtitle: { es: '   ' } } });
    expect(data.pages.map((p) => p.key)).toEqual(['home']);
    expect(data.pages[0]!.sections[0]!.content).toEqual({ title: { es: 'Mi borrador' } });
    expect(data.store).toBeNull();
    expect(data.origin).toBe('http://x.test/s/mi-sitio');
  });

  it('sin borrador usa lo guardado', () => {
    expect(buildSiteData(site, content(), {}).pages[0]!.sections[0]!.content).toEqual({ title: { es: 'Guardado' } });
  });
});

describe('vista previa real del editor', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const setup = (publish: ReturnType<typeof vi.fn>, page = 'home', locale: Locale = 'es') => {
    const data = ref<SiteData | null>(buildSiteData(site, content(), {}));
    const view = useLivePreview(data, ref(page), ref(locale), { publish: publish as never });
    return { data, view };
  };
  const edit = async (data: ReturnType<typeof setup>['data'], title: string) => {
    data.value = buildSiteData(site, content(), { 'home/hero': { title: { es: title } } });
    await nextTick();
  };

  it('manda el sitio tras una pausa, una sola vez aunque se siga escribiendo, y arma la direccion del iframe', async () => {
    const publish = vi.fn().mockResolvedValue('a'.repeat(24));
    const { data, view } = setup(publish);
    await vi.advanceTimersByTimeAsync(PREVIEW_DELAY_MS - 100);
    await edit(data, 'Hola');
    await vi.advanceTimersByTimeAsync(PREVIEW_DELAY_MS - 100);
    expect(publish).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish.mock.calls[0]![0].pages[0].sections[0].content).toEqual({ title: { es: 'Hola' } });
    expect(view.state.value).toBe('ready');
    expect(view.src.value).toBe(`http://sites.test/preview-draft/${'a'.repeat(24)}?v=1`);
  });

  it('el segundo envio reutiliza el id y cambia ?v para recargar el iframe', async () => {
    const publish = vi.fn().mockResolvedValue('b'.repeat(24));
    const { data, view } = setup(publish);
    await vi.advanceTimersByTimeAsync(PREVIEW_DELAY_MS);
    await edit(data, 'Otro');
    await vi.advanceTimersByTimeAsync(PREVIEW_DELAY_MS);
    expect(publish.mock.calls[1]![1]).toBe('b'.repeat(24));
    expect(view.src.value.endsWith('?v=2')).toBe(true);
  });

  it('si el contenido no cambio no manda nada de nuevo', async () => {
    const publish = vi.fn().mockResolvedValue('c'.repeat(24));
    const { data } = setup(publish);
    await vi.advanceTimersByTimeAsync(PREVIEW_DELAY_MS);
    data.value = buildSiteData(site, content(), {}); // otro objeto, mismo contenido
    await nextTick();
    await vi.advanceTimersByTimeAsync(PREVIEW_DELAY_MS * 3);
    expect(publish).toHaveBeenCalledTimes(1);
  });

  it('la pagina y el idioma que se editan van en la direccion (inicio sin ruta, otras paginas y /en)', async () => {
    const publish = vi.fn().mockResolvedValue('d'.repeat(24));
    const about = setup(publish, 'about');
    const en = setup(publish, 'home', 'en');
    await vi.advanceTimersByTimeAsync(PREVIEW_DELAY_MS);
    expect(about.view.src.value).toContain('/preview-draft/' + 'd'.repeat(24) + '/about?');
    expect(en.view.src.value).toContain('/preview-draft/' + 'd'.repeat(24) + '/en?');
  });

  it('la respuesta tardia de un envio viejo no pisa a la del nuevo', async () => {
    const slow = deferred<string>();
    const publish = vi.fn().mockReturnValueOnce(slow.promise).mockResolvedValueOnce('e'.repeat(24));
    const { data, view } = setup(publish);
    await vi.advanceTimersByTimeAsync(PREVIEW_DELAY_MS); // envio 1 (queda colgado)
    await edit(data, 'Nuevo');
    await vi.advanceTimersByTimeAsync(PREVIEW_DELAY_MS); // envio 2 (responde)
    slow.resolve('f'.repeat(24)); // llega tarde la del envio 1
    await vi.advanceTimersByTimeAsync(0);
    expect(view.id.value).toBe('e'.repeat(24));
    expect(view.src.value).toContain('e'.repeat(24));
  });

  it('si falla avisa, no rompe y se puede reintentar', async () => {
    const publish = vi.fn().mockRejectedValueOnce(new Error('sin red')).mockResolvedValueOnce('1'.repeat(24));
    const { view } = setup(publish);
    await vi.advanceTimersByTimeAsync(PREVIEW_DELAY_MS);
    expect(view.state.value).toBe('error');
    expect(view.src.value).toBe('');
    await view.retry();
    expect(view.state.value).toBe('ready');
    expect(view.src.value).toContain('1'.repeat(24));
  });
});

describe('vista previa real apagada', () => {
  it('con enabled=false (produccion) no manda nada al servidor de sitios', async () => {
    vi.useFakeTimers();
    const publish = vi.fn();
    const data = ref<SiteData | null>(buildSiteData(site, content(), {}));
    const view = useLivePreview(data, ref('home'), ref<Locale>('es'), { enabled: false, publish: publish as never });
    await vi.advanceTimersByTimeAsync(PREVIEW_DELAY_MS * 3);
    expect(publish).not.toHaveBeenCalled();
    expect(view.src.value).toBe('');
    vi.useRealTimers();
  });
});
