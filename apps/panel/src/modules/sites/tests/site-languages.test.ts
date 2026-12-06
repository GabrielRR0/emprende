import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { useSiteLanguages } from '../composables/useSiteLanguages';
import { sitesService, type Site } from '../services/sites.service';

vi.mock('../services/sites.service', () => ({ sitesService: { get: vi.fn(), changeLocales: vi.fn() } }));
const service = vi.mocked(sitesService);
const site = (locales: Site['locales']) => ({ id: 's1', name: 'Dulce', locales }) as Site;
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => {
    resolve = ok;
  });
  return { promise, resolve };
};

beforeEach(() => vi.clearAllMocks());

describe('idiomas del sitio (solo espanol o espanol + ingles)', () => {
  it('apagar el ingles deja el sitio solo en espanol', async () => {
    service.get.mockResolvedValue(site(['es', 'en']));
    service.changeLocales.mockResolvedValue(site(['es']));
    const view = useSiteLanguages('s1');
    await view.load();
    expect(view.english.value).toBe(true);
    await view.setEnglish(false);
    expect(service.changeLocales).toHaveBeenCalledWith('s1', ['es']);
    expect(view.english.value).toBe(false);
    expect(view.saved.value).toBe(true);
  });

  it('encender el ingles manda es + en', async () => {
    service.get.mockResolvedValue(site(['es']));
    service.changeLocales.mockResolvedValue(site(['es', 'en']));
    const view = useSiteLanguages('s1');
    await view.load();
    await view.setEnglish(true);
    expect(service.changeLocales).toHaveBeenCalledWith('s1', ['es', 'en']);
    expect(view.english.value).toBe(true);
  });

  it('un doble clic manda UN solo cambio', async () => {
    service.get.mockResolvedValue(site(['es']));
    const pending = deferred<Site>();
    service.changeLocales.mockReturnValue(pending.promise);
    const view = useSiteLanguages('s1');
    await view.load();
    void view.setEnglish(true);
    void view.setEnglish(true);
    expect(service.changeLocales).toHaveBeenCalledTimes(1);
    pending.resolve(site(['es', 'en']));
    await vi.waitFor(() => expect(view.saving.value).toBe(false));
  });

  it('si el API lo rechaza, el interruptor sigue como estaba el sitio y se avisa', async () => {
    service.get.mockResolvedValue(site(['es', 'en']));
    service.changeLocales.mockRejectedValue(new ApiError(400, 'X', 'No se pudo'));
    const view = useSiteLanguages('s1');
    await view.load();
    await view.setEnglish(false);
    expect(view.english.value).toBe(true);
    expect(view.error.value).not.toBe('');
    expect(view.saving.value).toBe(false);
  });

  it('pedir lo que el sitio ya tiene no llama al API', async () => {
    service.get.mockResolvedValue(site(['es']));
    const view = useSiteLanguages('s1');
    await view.load();
    await view.setEnglish(false);
    expect(service.changeLocales).not.toHaveBeenCalled();
  });
});
