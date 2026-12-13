import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { ApiError } from '@/lib/api';
import { useCreateSite } from '../composables/useCreateSite';
import { sitesService, type Site } from '../services/sites.service';
import { slugFromName } from '../utils/slug-suggestion';

vi.mock('../services/sites.service', () => ({ sitesService: { slugCheck: vi.fn(), templates: vi.fn(), create: vi.fn(), mine: vi.fn() } }));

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

describe('crear el sitio', () => {
  async function ready(onCreated = vi.fn()) {
    service.slugCheck.mockResolvedValue(check('pan-rico', true));
    service.templates.mockResolvedValue([]);
    const wizard = useCreateSite(onCreated);
    wizard.form.name = 'Pan Rico';
    await settle();
    wizard.form.category = 'productos';
    await settle(); // cambiar de tipo limpia la plantilla elegida: se elige despues
    wizard.form.templateId = 'productos-vitrina';
    wizard.step.value = 4;
    return { wizard, onCreated };
  }

  it('un doble clic crea un solo sitio (el candado se toma antes de esperar al API)', async () => {
    const pending = deferred<Site>();
    service.create.mockReturnValue(pending.promise);
    const { wizard, onCreated } = await ready();
    const first = wizard.submit();
    const second = wizard.submit();
    expect(service.create).toHaveBeenCalledTimes(1);
    expect(wizard.busy.value).toBe(true);
    pending.resolve({ id: 's1' } as Site);
    await Promise.all([first, second]);
    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(wizard.busy.value).toBe(false);
  });

  it('manda lo elegido: nombre, direccion, categoria, plantilla e idiomas', async () => {
    service.create.mockResolvedValue({ id: 's1' } as Site);
    const { wizard } = await ready();
    wizard.form.english = true;
    await wizard.submit();
    expect(service.create).toHaveBeenCalledWith({ name: 'Pan Rico', slug: 'pan-rico', category: 'productos', templateId: 'productos-vitrina', locales: ['es', 'en'] });
  });

  it('si otra persona tomo la direccion, vuelve al paso 1 con el aviso y deja reintentar', async () => {
    service.create.mockRejectedValue(new ApiError(409, 'SLUG_TAKEN', 'tomado'));
    const { wizard, onCreated } = await ready();
    await wizard.submit();
    expect(onCreated).not.toHaveBeenCalled();
    expect(wizard.step.value).toBe(1);
    expect(wizard.slugState.value.kind).toBe('problem');
    expect(wizard.busy.value).toBe(false);
  });

  it('no avanza sin elegir tipo ni plantilla', async () => {
    service.slugCheck.mockResolvedValue(check('pan-rico', true));
    const wizard = useCreateSite(() => undefined);
    wizard.step.value = 2;
    expect(wizard.canNext.value).toBe(false);
    wizard.step.value = 3;
    expect(wizard.canNext.value).toBe(false);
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
