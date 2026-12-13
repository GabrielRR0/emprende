import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { ApiError } from '@/lib/api';
import { useCreateSite, whatsappLink } from '../composables/useCreateSite';
import { catalogService } from '@/modules/catalog';
import { contentService } from '../services/content.service';
import { sitesService, type Site, type TemplateSummary } from '../services/sites.service';
import { slugFromName } from '../utils/slug-suggestion';

vi.mock('../services/sites.service', () => ({ sitesService: { slugCheck: vi.fn(), templates: vi.fn(), create: vi.fn(), mine: vi.fn(), changeTemplate: vi.fn(), changeStoreTemplate: vi.fn(), changeTheme: vi.fn(), publish: vi.fn() } }));
vi.mock('../services/content.service', () => ({ contentService: { read: vi.fn(), saveSection: vi.fn() } }));
vi.mock('@/modules/catalog', () => ({ catalogService: { create: vi.fn() } }));

const service = vi.mocked(sitesService);
const content = vi.mocked(contentService);
const catalog = vi.mocked(catalogService);
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((ok, fail) => {
    resolve = ok;
    reject = fail;
  });
  return { promise, resolve, reject };
};
const check = (slug: string, available: boolean) => ({ slug, available, problem: available ? null : 'Ya esta tomado' });
const settle = async () => {
  await vi.advanceTimersByTimeAsync(400);
  await nextTick();
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
});
afterEach(() => vi.useRealTimers());

describe('direccion del sitio (slug)', () => {
  it('sigue al nombre hasta que la persona la edita', async () => {
    service.slugCheck.mockResolvedValue(check('x', true));
    const wizard = useCreateSite(() => undefined);
    wizard.form.name = 'Panadería Ñandú';
    await nextTick();
    expect(wizard.form.slug).toBe('panaderia-nandu');
    wizard.editSlug('mi-pan');
    wizard.form.name = 'Otro nombre';
    await nextTick();
    expect(wizard.form.slug).toBe('mi-pan');
  });

  it('un formato invalido se rechaza sin llamar al API', async () => {
    const wizard = useCreateSite(() => undefined);
    wizard.editSlug('Mal Slug!');
    await settle();
    expect(wizard.slugState.value.kind).toBe('problem');
    expect(service.slugCheck).not.toHaveBeenCalled();
  });

  it('una respuesta tardia de una direccion vieja no pisa a la nueva', async () => {
    const first = deferred<ReturnType<typeof check>>();
    const second = deferred<ReturnType<typeof check>>();
    service.slugCheck.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const wizard = useCreateSite(() => undefined);
    wizard.editSlug('pan-viejo');
    await settle();
    wizard.editSlug('pan-nuevo');
    await settle();
    second.resolve(check('pan-nuevo', true));
    await settle();
    expect(wizard.slugState.value.kind).toBe('free');
    first.resolve(check('pan-viejo', false));
    await settle();
    expect(wizard.slugState.value.kind).toBe('free');
  });

  it('una direccion libre muestra la direccion completa que entrega el API (por ruta o por subdominio)', async () => {
    service.slugCheck.mockResolvedValue({ ...check('pan', true), url: 'https://mitienda.vercel.app/s/pan' });
    const wizard = useCreateSite(() => undefined);
    wizard.editSlug('pan');
    await settle();
    expect(wizard.slugState.value).toEqual({ kind: 'free', url: 'https://mitienda.vercel.app/s/pan' });
  });

  it('no se puede avanzar mientras la direccion se revisa o si no esta libre', async () => {
    service.slugCheck.mockResolvedValue(check('pan', false));
    const wizard = useCreateSite(() => undefined);
    wizard.form.name = 'Pan';
    wizard.editSlug('pan');
    await nextTick();
    expect(wizard.canNext.value).toBe(false);
    await settle();
    expect(wizard.slugState.value.kind).toBe('problem');
    expect(wizard.canNext.value).toBe(false);
  });
});

const tpl = (id: string, category: TemplateSummary['category'], over: Partial<TemplateSummary> = {}): TemplateSummary => ({ id, category, kind: 'site', name: { es: id }, description: { es: '' }, minPlan: null, featured: false, ...over });
const TEMPLATES: TemplateSummary[] = [tpl('productos-vitrina', 'productos'), tpl('servicios-claro', 'servicios'), tpl('servicios-pro', 'servicios', { minPlan: 'PRO' }), tpl('tienda-lista', 'tienda', { kind: 'store' })];
const created = (over: Partial<Site> = {}) => ({ id: 's1', category: 'productos', templateId: 'productos-vitrina', storeTemplateId: null, currency: 'CLP', url: 'https://x/s/pan-rico', ...over }) as Site;

/** Un recorrido listo para salir del paso del diseño: tipo, nombre libre y plantillas cargadas. */
async function atDesign(category: 'productos' | 'servicios' = 'productos', onDone = vi.fn()) {
  service.slugCheck.mockResolvedValue(check('pan-rico', true));
  service.templates.mockResolvedValue(TEMPLATES);
  const wizard = useCreateSite(onDone);
  await wizard.loadTemplates();
  wizard.pickCategory(category);
  wizard.form.name = 'Pan Rico';
  await settle();
  wizard.step.value = 3;
  return { wizard, onDone };
}

describe('elegir el diseño y crear el sitio', () => {
  it('elegir el tipo deja elegida la primera plantilla gratis de ese tipo', async () => {
    const { wizard } = await atDesign('servicios');
    expect(wizard.form.templateId).toBe('servicios-claro');
  });

  it('un doble clic en Siguiente crea un solo sitio (el candado se toma antes de esperar al API)', async () => {
    const pending = deferred<Site>();
    service.create.mockReturnValue(pending.promise);
    const { wizard } = await atDesign();
    const first = wizard.next();
    const second = wizard.next();
    expect(service.create).toHaveBeenCalledTimes(1);
    expect(wizard.busy.value).toBe(true);
    pending.resolve(created());
    await Promise.all([first, second]);
    expect(wizard.step.value).toBe(4);
    expect(wizard.busy.value).toBe(false);
  });

  it('manda lo elegido: nombre, direccion, tipo, plantilla y solo español', async () => {
    service.create.mockResolvedValue(created());
    const { wizard } = await atDesign();
    await wizard.next();
    expect(service.create).toHaveBeenCalledWith({ name: 'Pan Rico', slug: 'pan-rico', category: 'productos', templateId: 'productos-vitrina', locales: ['es'] });
  });

  it('con tienda elegida la activa despues de crear; para otros tipos no la manda', async () => {
    service.create.mockResolvedValue(created());
    service.changeStoreTemplate.mockResolvedValue(created({ storeTemplateId: 'tienda-lista' }));
    const { wizard } = await atDesign();
    wizard.form.storeTemplateId = 'tienda-lista';
    await wizard.next();
    expect(service.changeStoreTemplate).toHaveBeenCalledWith('s1', 'tienda-lista');
    service.create.mockResolvedValue(created({ category: 'servicios', templateId: 'servicios-claro' }));
    const other = await atDesign('servicios');
    other.wizard.form.storeTemplateId = 'tienda-lista';
    await other.wizard.next();
    expect(service.changeStoreTemplate).toHaveBeenCalledTimes(1);
  });

  it('si falla algo despues de crear, el sitio queda y reintentar no lo crea otra vez', async () => {
    service.create.mockResolvedValue(created());
    service.changeStoreTemplate.mockRejectedValueOnce(new ApiError(500, 'X', 'falla')).mockResolvedValueOnce(created({ storeTemplateId: 'tienda-lista' }));
    const { wizard } = await atDesign();
    wizard.form.storeTemplateId = 'tienda-lista';
    await wizard.next();
    expect(wizard.step.value).toBe(3);
    expect(wizard.site.value?.id).toBe('s1');
    expect(wizard.error.value).not.toBe('');
    await wizard.next();
    expect(service.create).toHaveBeenCalledTimes(1);
    expect(wizard.step.value).toBe(4);
  });

  it('si otra persona tomo la direccion, vuelve al paso del nombre con el aviso y deja reintentar', async () => {
    service.create.mockRejectedValue(new ApiError(409, 'SLUG_TAKEN', 'tomado'));
    const { wizard } = await atDesign();
    await wizard.next();
    expect(wizard.step.value).toBe(2);
    expect(wizard.site.value).toBeNull();
    expect(wizard.slugState.value.kind).toBe('problem');
    expect(wizard.busy.value).toBe(false);
  });

  it('despues de crear no se vuelve al nombre, y cambiar de diseño actualiza el sitio sin crear otro', async () => {
    service.create.mockResolvedValue(created({ category: 'servicios', templateId: 'servicios-claro' }));
    service.changeTemplate.mockResolvedValue(created({ category: 'servicios', templateId: 'servicios-otro' }));
    const { wizard } = await atDesign('servicios');
    await wizard.next();
    wizard.step.value = 3;
    expect(wizard.canBack.value).toBe(false);
    wizard.form.templateId = 'servicios-otro';
    await wizard.next();
    expect(service.create).toHaveBeenCalledTimes(1);
    expect(service.changeTemplate).toHaveBeenCalledWith('s1', 'servicios-otro');
  });

  it('una plantilla de pago no se elige; una de otro tipo cambia el tipo antes de crear y no despues', async () => {
    const { wizard } = await atDesign();
    wizard.pickTemplate(TEMPLATES[2]!);
    expect(wizard.form.templateId).toBe('productos-vitrina');
    wizard.pickTemplate(TEMPLATES[1]!);
    expect(wizard.form.category).toBe('servicios');
    expect(wizard.form.templateId).toBe('servicios-claro');
    service.create.mockResolvedValue(created({ category: 'servicios', templateId: 'servicios-claro' }));
    await wizard.next();
    wizard.pickTemplate(TEMPLATES[0]!);
    expect(wizard.form.templateId).toBe('servicios-claro');
  });

  it('no avanza sin elegir tipo, y en el diseño espera a tener plantilla', () => {
    const wizard = useCreateSite(() => undefined);
    expect(wizard.canNext.value).toBe(false);
    wizard.step.value = 3;
    expect(wizard.canNext.value).toBe(false);
  });
});

describe('estilo, productos, contacto y publicar', () => {
  async function afterCreate(category: 'productos' | 'servicios' = 'productos') {
    service.create.mockResolvedValue(created({ category, templateId: 'x' }));
    const ctx = await atDesign(category);
    await ctx.wizard.next();
    return ctx;
  }

  it('el estilo manda solo color y modo, con el candado puesto desde antes', async () => {
    const pending = deferred<Site>();
    service.changeTheme.mockReturnValue(pending.promise);
    const { wizard } = await afterCreate();
    wizard.form.color = '#1F5FD0';
    wizard.form.mode = 'dark';
    const a = wizard.next();
    const b = wizard.next();
    expect(service.changeTheme).toHaveBeenCalledTimes(1);
    expect(service.changeTheme).toHaveBeenCalledWith('s1', { primary: '#1F5FD0', mode: 'dark' });
    pending.resolve(created());
    await Promise.all([a, b]);
    expect(wizard.step.value).toBe(5);
  });

  it('un color que no es #rrggbb no deja avanzar', async () => {
    const { wizard } = await afterCreate();
    wizard.form.color = 'azul';
    expect(wizard.canNext.value).toBe(false);
  });

  it('un doble clic en Agregar crea un solo producto; el precio se guarda en unidad menor y el servicio es SERVICE', async () => {
    const pending = deferred<{ id: string }>();
    catalog.create.mockReturnValue(pending.promise as never);
    const { wizard } = await afterCreate('servicios');
    wizard.form.productName = 'Asesoría';
    wizard.form.productPrice = '12.990';
    const a = wizard.addProduct();
    const b = wizard.addProduct();
    expect(catalog.create).toHaveBeenCalledTimes(1);
    expect(catalog.create).toHaveBeenCalledWith('s1', { kind: 'SERVICE', name: { es: 'Asesoría' }, price: 12990 });
    pending.resolve({ id: 'i1' });
    await Promise.all([a, b]);
    expect(wizard.products.value).toEqual([{ id: 'i1', name: 'Asesoría', price: '12.990' }]);
    expect(wizard.form.productName).toBe('');
  });

  it('sin precio valido no se agrega, y sin ningun producto no se avanza; si el API falla no queda en la lista', async () => {
    const { wizard } = await afterCreate();
    wizard.step.value = 5;
    wizard.form.productName = 'Vela';
    wizard.form.productPrice = 'abc';
    expect(wizard.canAddProduct.value).toBe(false);
    wizard.form.productPrice = '9990';
    catalog.create.mockRejectedValue(new ApiError(409, 'PLAN_LIMIT_REACHED', 'limite'));
    await wizard.addProduct();
    expect(wizard.products.value).toEqual([]);
    expect(wizard.error.value).not.toBe('');
    expect(wizard.canNext.value).toBe(false);
  });

  it('el WhatsApp se guarda como enlace y conserva lo demas de la seccion de contacto', async () => {
    const { wizard } = await afterCreate();
    wizard.step.value = 6;
    wizard.form.whatsapp = '+56 9 1234 5678';
    content.read.mockResolvedValue({ pages: [{ key: 'contacto', sections: [{ key: 'contacto', fields: { whatsapp: {}, email: {} }, content: { email: 'a@b.cl', tagline: 'Hola' } }] }] } as never);
    content.saveSection.mockResolvedValue({} as never);
    await wizard.next();
    expect(content.saveSection).toHaveBeenCalledWith('s1', 'contacto', 'contacto', { email: 'a@b.cl', tagline: 'Hola', whatsapp: 'https://wa.me/56912345678' });
    expect(wizard.step.value).toBe(7);
  });

  it('un numero que no parece teléfono no deja avanzar, y sin sección de contacto no se inventa una', async () => {
    expect(whatsappLink('123')).toBeNull();
    expect(whatsappLink('+56 9 1234 5678')).toBe('https://wa.me/56912345678');
    const { wizard } = await afterCreate();
    wizard.step.value = 6;
    wizard.form.whatsapp = 'hola';
    expect(wizard.canNext.value).toBe(false);
    wizard.form.whatsapp = '56912345678';
    content.read.mockResolvedValue({ pages: [] } as never);
    content.saveSection.mockClear();
    await wizard.next();
    expect(content.saveSection).not.toHaveBeenCalled();
    expect(wizard.step.value).toBe(7);
  });

  it('publicar avanza al final; si falla se queda en el paso y no sale', async () => {
    const { wizard, onDone } = await afterCreate();
    wizard.step.value = 7;
    service.publish.mockRejectedValueOnce(new ApiError(500, 'X', 'falla'));
    await wizard.next();
    expect(wizard.step.value).toBe(7);
    expect(wizard.busy.value).toBe(false);
    service.publish.mockResolvedValue(created());
    await wizard.next();
    expect(wizard.step.value).toBe(8);
    wizard.form.pickup = true;
    wizard.finish();
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ id: 's1' }), { places: true });
  });

  it('el final solo sale del recorrido estando en el último paso', async () => {
    const { wizard, onDone } = await afterCreate();
    wizard.finish();
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe('slugFromName', () => {
  it('quita tildes y simbolos, usa guiones y respeta el largo', () => {
    expect(slugFromName('  Café & Té  Ñandú!! ')).toBe('cafe-te-nandu');
    expect(slugFromName('a'.repeat(60))).toHaveLength(40);
    expect(slugFromName('---')).toBe('');
    expect(slugFromName(`${'a'.repeat(39)} b`)).toBe('a'.repeat(39));
  });
});
