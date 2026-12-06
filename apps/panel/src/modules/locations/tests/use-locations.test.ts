import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { useLocations } from '../composables/useLocations';
import { locationsService, type Listed, type Place, type Zone } from '../services/locations.service';

vi.mock('../services/locations.service', () => ({
  locationsService: { places: vi.fn(), zones: vi.fn(), createPlace: vi.fn(), updatePlace: vi.fn(), removePlace: vi.fn(), createZone: vi.fn(), updateZone: vi.fn(), removeZone: vi.fn() },
}));

const service = vi.mocked(locationsService);
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => (resolve = ok));
  return { promise, resolve };
};
const listed = <T>(...items: T[]): Listed<T> => ({ items, limit: 1 });
const place = (id: string) => ({ id, name: { es: id } }) as Place;
const input = { name: { es: 'Local' }, address: 'Calle 1', lat: -33, lng: -70, hours: null, phone: null };

beforeEach(() => {
  vi.clearAllMocks();
  service.places.mockResolvedValue(listed());
  service.zones.mockResolvedValue(listed<Zone>());
});

describe('useLocations', () => {
  it('una carga vieja que llega tarde no pisa a la nueva', async () => {
    const slow = deferred<Listed<Place>>();
    service.places.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(listed(place('nueva')));
    const data = useLocations('s1');
    const first = data.load();
    await data.load();
    expect(data.places.value.items.map((p) => p.id)).toEqual(['nueva']);
    slow.resolve(listed(place('vieja')));
    await first;
    expect(data.places.value.items.map((p) => p.id)).toEqual(['nueva']);
  });

  it('un doble clic en guardar manda una sola peticion (el candado se toma antes de esperar)', async () => {
    const pending = deferred<Place>();
    service.createPlace.mockReturnValue(pending.promise);
    const data = useLocations('s1');
    const a = data.savePlace(null, input);
    const b = data.savePlace(null, input);
    expect(service.createPlace).toHaveBeenCalledTimes(1);
    expect(data.busy.value).toBe(true);
    expect(await b).toBe(false);
    pending.resolve(place('p1'));
    expect(await a).toBe(true);
    expect(data.busy.value).toBe(false);
  });

  it('despues de guardar recarga la lista real del API; si falla, devuelve false con el error y libera el candado', async () => {
    service.createPlace.mockResolvedValue(place('p1'));
    service.places.mockResolvedValueOnce(listed()).mockResolvedValueOnce(listed(place('p1')));
    const data = useLocations('s1');
    await data.load();
    await data.savePlace(null, input);
    expect(data.places.value.items.map((p) => p.id)).toEqual(['p1']);

    service.updateZone.mockRejectedValue(new ApiError(403, 'PLAN_LIMIT_REACHED', 'limite'));
    expect(await data.saveZone('z1', { name: { es: 'Z' }, lat: 0, lng: 0, radiusKm: 1, fee: 0, eta: null, active: true })).toBe(false);
    expect(data.error.value).not.toBe('');
    expect(data.busy.value).toBe(false);
  });

  it('usa crear sin id y editar con id; borrar llama al borrado de su tipo', async () => {
    service.createPlace.mockResolvedValue(place('a'));
    service.updatePlace.mockResolvedValue(place('a'));
    const data = useLocations('s1');
    await data.savePlace(null, input);
    await data.savePlace('p9', input);
    await data.removeZone('z2');
    expect(service.createPlace).toHaveBeenCalledWith('s1', input);
    expect(service.updatePlace).toHaveBeenCalledWith('s1', 'p9', input);
    expect(service.removeZone).toHaveBeenCalledWith('s1', 'z2');
  });
});
