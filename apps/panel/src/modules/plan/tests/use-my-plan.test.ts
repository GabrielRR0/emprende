import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { useMyPlan } from '../composables/useMyPlan';
import { planService, type Plan, type PlanList } from '../services/plan.service';

vi.mock('../services/plan.service', () => ({ planService: { list: vi.fn() } }));
const get = vi.fn();
vi.mock('@/modules/sites', () => ({ sitesService: { get: (...args: unknown[]) => get(...args) } }));

const service = vi.mocked(planService);
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => (resolve = ok));
  return { promise, resolve };
};
const plan = (code: string, rank: number) => ({ code, rank }) as Plan;
const list = (...items: Plan[]): PlanList => ({ items, billingEnabled: false });

beforeEach(() => {
  vi.clearAllMocks();
  get.mockResolvedValue({ id: 's1', plan: { code: 'free' } });
});

describe('useMyPlan', () => {
  it('ordena los planes de menor a mayor', async () => {
    service.list.mockResolvedValue(list(plan('pro', 2), plan('free', 0), plan('basic', 1)));
    const data = useMyPlan('s1');
    await data.load();
    expect(data.plans.value.items.map((p) => p.code)).toEqual(['free', 'basic', 'pro']);
  });

  it('una carga vieja que llega tarde no pisa a la nueva', async () => {
    const slow = deferred<PlanList>();
    service.list.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(list(plan('nueva', 0)));
    const data = useMyPlan('s1');
    const first = data.load();
    await data.load();
    slow.resolve(list(plan('vieja', 0)));
    await first;
    expect(data.plans.value.items.map((p) => p.code)).toEqual(['nueva']);
    expect(data.loading.value).toBe(false);
  });

  it('si falla muestra el error y deja de cargar', async () => {
    service.list.mockRejectedValue(new ApiError(500, 'X', 'falla'));
    const data = useMyPlan('s1');
    await data.load();
    expect(data.error.value).not.toBe('');
    expect(data.loading.value).toBe(false);
  });
});
