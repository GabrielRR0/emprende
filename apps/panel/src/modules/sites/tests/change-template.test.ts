import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { useChangeTemplate } from '../composables/useChangeTemplate';
import { sitesService, type Site, type TemplateSummary } from '../services/sites.service';

vi.mock('../services/sites.service', () => ({ sitesService: { get: vi.fn(), templates: vi.fn(), changeTemplate: vi.fn(), changeStoreTemplate: vi.fn() } }));

const service = vi.mocked(sitesService);
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((ok, fail) => {
    resolve = ok;
    reject = fail;
  });
  return { promise, resolve, reject };
};
const site = (templateId: string, extra: Partial<Site> = {}) => ({ id: 's1', slug: 'dulce', name: 'Dulce', category: 'productos', templateId, status: 'PUBLISHED', suspended: false, url: 'http://dulce.localhost:4321', ...extra }) as Site;
const tpl = (id: string, extra: Partial<TemplateSummary> = {}) => ({ id, category: 'productos', kind: 'site', name: { es: id }, description: { es: '' }, minPlan: null, featured: false, ...extra }) as TemplateSummary;

beforeEach(() => vi.clearAllMocks());

describe('cambiar la plantilla de un sitio', () => {
  it('carga TODAS las plantillas y las separa en pestanas por tipo de negocio (la de su tipo primero)', async () => {
    service.get.mockResolvedValue(site('productos-vitrina'));
    service.templates.mockResolvedValue([tpl('servicios-estudio', { category: 'servicios' }), tpl('productos-vitrina'), tpl('productos-regalos'), tpl('tienda-a', { category: 'tienda', kind: 'store' })]);
    const view = useChangeTemplate('s1');
    await view.load();
    expect(service.templates).toHaveBeenCalledWith();
    expect(view.tabs.value.map((t) => [t.category, t.count])).toEqual([['servicios', 1], ['productos', 2], ['tienda', 1]]);
    expect(view.tab.value).toBe('productos');
    expect(view.visible.value.map((t) => t.id)).toEqual(['productos-vitrina', 'productos-regalos']);
    expect(view.loading.value).toBe(false);
  });

  it('una plantilla de otro tipo de negocio se ve pero no se aplica (no llama al API)', async () => {
    service.get.mockResolvedValue(site('productos-vitrina'));
    service.templates.mockResolvedValue([tpl('productos-vitrina'), tpl('servicios-estudio', { category: 'servicios' })]);
    const view = useChangeTemplate('s1');
    await view.load();
    expect(view.canApply(view.templates.value[1]!)).toBe(false);
    await view.apply('servicios-estudio');
    expect(service.changeTemplate).not.toHaveBeenCalled();
  });

  it('una plantilla de tienda cambia la tienda del sitio, no su plantilla', async () => {
    service.get.mockResolvedValue(site('productos-vitrina', { storeTemplateId: null }));
    service.templates.mockResolvedValue([tpl('productos-vitrina'), tpl('tienda-a', { category: 'tienda', kind: 'store' })]);
    service.changeStoreTemplate.mockResolvedValue(site('productos-vitrina', { storeTemplateId: 'tienda-a' }));
    const view = useChangeTemplate('s1');
    await view.load();
    await view.apply('tienda-a');
    expect(service.changeStoreTemplate).toHaveBeenCalledWith('s1', 'tienda-a');
    expect(service.changeTemplate).not.toHaveBeenCalled();
    expect(view.isCurrent(view.templates.value[1]!)).toBe(true);
  });

  it('un doble clic manda UN solo cambio (el candado se toma antes de esperar al API)', async () => {
    service.get.mockResolvedValue(site('productos-vitrina'));
    service.templates.mockResolvedValue([tpl('productos-vitrina'), tpl('productos-regalos')]);
    const view = useChangeTemplate('s1');
    await view.load();
    const pending = deferred<Site>();
    service.changeTemplate.mockReturnValue(pending.promise);
    void view.apply('productos-regalos');
    void view.apply('productos-regalos');
    expect(service.changeTemplate).toHaveBeenCalledTimes(1);
    pending.resolve(site('productos-regalos'));
    await vi.waitFor(() => expect(view.busyId.value).toBeNull());
    expect(view.site.value?.templateId).toBe('productos-regalos');
    expect(view.applied.value).toBe('productos-regalos');
  });

  it('mientras se aplica una plantilla no se acepta otra', async () => {
    service.get.mockResolvedValue(site('a'));
    service.templates.mockResolvedValue([tpl('a'), tpl('b'), tpl('c')]);
    const view = useChangeTemplate('s1');
    await view.load();
    const pending = deferred<Site>();
    service.changeTemplate.mockReturnValue(pending.promise);
    void view.apply('b');
    void view.apply('c');
    expect(service.changeTemplate).toHaveBeenCalledTimes(1);
    expect(service.changeTemplate).toHaveBeenCalledWith('s1', 'b');
    pending.resolve(site('b'));
    await vi.waitFor(() => expect(view.busyId.value).toBeNull());
  });

  it('elegir la plantilla que ya tiene el sitio no llama al API', async () => {
    service.get.mockResolvedValue(site('a'));
    service.templates.mockResolvedValue([tpl('a'), tpl('b')]);
    const view = useChangeTemplate('s1');
    await view.load();
    await view.apply('a');
    expect(service.changeTemplate).not.toHaveBeenCalled();
  });

  it('si el API rechaza el cambio, la plantilla actual no cambia en pantalla y se libera el candado', async () => {
    service.get.mockResolvedValue(site('a'));
    service.templates.mockResolvedValue([tpl('a'), tpl('b')]);
    const view = useChangeTemplate('s1');
    await view.load();
    service.changeTemplate.mockRejectedValue(new ApiError(403, 'TEMPLATE_NEEDS_PLAN', 'Esa plantilla requiere un plan superior'));
    await view.apply('b');
    expect(view.site.value?.templateId).toBe('a');
    expect(view.applied.value).toBe('');
    expect(view.error.value).not.toBe('');
    expect(view.busyId.value).toBeNull();
  });

  it('la respuesta tardia de una carga vieja no pisa a la nueva (reintentar)', async () => {
    const first = deferred<Site>();
    service.get.mockReturnValueOnce(first.promise).mockResolvedValueOnce(site('nuevo'));
    service.templates.mockResolvedValue([tpl('nuevo')]);
    const view = useChangeTemplate('s1');
    const slow = view.load();
    await view.load();
    first.resolve(site('viejo'));
    await slow;
    expect(view.site.value?.templateId).toBe('nuevo');
  });
});
