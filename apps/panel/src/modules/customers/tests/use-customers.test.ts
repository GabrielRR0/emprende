import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { useCustomers } from '../composables/useCustomers';
import { useLeads } from '../composables/useLeads';
import { customersService, type Customer, type CustomerList, type Lead, type LeadList } from '../services/customers.service';

vi.mock('../services/customers.service', () => ({ customersService: { customers: vi.fn(), leads: vi.fn(), setRead: vi.fn() } }));

const service = vi.mocked(customersService);
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => (resolve = ok));
  return { promise, resolve };
};
const customer = (id: string) => ({ id, name: id }) as Customer;
const clients = (ids: string[], nextCursor: string | null = null): CustomerList => ({ items: ids.map(customer), nextCursor });
const lead = (id: string, read = false) => ({ id, read }) as Lead;
const leads = (items: Lead[], unread = items.filter((l) => !l.read).length, nextCursor: string | null = null): LeadList => ({ items, unread, nextCursor });

beforeEach(() => {
  vi.clearAllMocks();
  service.customers.mockResolvedValue(clients([]));
  service.leads.mockResolvedValue(leads([]));
});

describe('useCustomers', () => {
  it('una busqueda vieja que llega tarde no pisa a la nueva', async () => {
    const slow = deferred<CustomerList>();
    service.customers.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(clients(['ana']));
    const data = useCustomers('s1');
    data.q.value = 'a';
    const first = data.load();
    data.q.value = 'ana';
    await data.load();
    slow.resolve(clients(['viejo']));
    await first;
    expect(data.items.value.map((c) => c.id)).toEqual(['ana']);
    expect(service.customers).toHaveBeenLastCalledWith('s1', 'ana');
  });

  it('"ver mas" no duplica y se descarta si hubo otra busqueda en medio', async () => {
    service.customers.mockResolvedValueOnce(clients(['a'], 'a'));
    const data = useCustomers('s1');
    await data.load();
    const slow = deferred<CustomerList>();
    service.customers.mockReturnValueOnce(slow.promise);
    const more = data.more();
    service.customers.mockResolvedValueOnce(clients(['nuevo']));
    await data.load();
    slow.resolve(clients(['viejo']));
    await more;
    expect(data.items.value.map((c) => c.id)).toEqual(['nuevo']);
  });
});

describe('useLeads', () => {
  it('marcar leido manda una sola peticion con doble clic y ajusta el contador con lo que devuelve el API', async () => {
    service.leads.mockResolvedValue(leads([lead('l1'), lead('l2')]));
    const pending = deferred<Lead>();
    service.setRead.mockReturnValue(pending.promise);
    const data = useLeads('s1');
    await data.load();
    const target = data.items.value[0]!;
    const a = data.setRead(target, true);
    const b = data.setRead(target, true);
    expect(service.setRead).toHaveBeenCalledTimes(1);
    expect(await b).toBe(false);
    pending.resolve(lead('l1', true));
    expect(await a).toBe(true);
    expect(data.items.value[0]!.read).toBe(true);
    expect(data.unread.value).toBe(1);
    expect(data.busy.value).toEqual([]);
  });

  it('si el API rechaza, el mensaje y el contador siguen igual, con el error y el candado liberado', async () => {
    service.leads.mockResolvedValue(leads([lead('l1')]));
    service.setRead.mockRejectedValue(new ApiError(500, 'X', 'falla'));
    const data = useLeads('s1');
    await data.load();
    expect(await data.setRead(data.items.value[0]!, true)).toBe(false);
    expect(data.items.value[0]!.read).toBe(false);
    expect(data.unread.value).toBe(1);
    expect(data.error.value).not.toBe('');
    expect(data.busy.value).toEqual([]);
  });

  it('una carga vieja no pisa a la nueva y no se puede marcar mientras carga', async () => {
    const slow = deferred<LeadList>();
    service.leads.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(leads([lead('nuevo')]));
    const data = useLeads('s1');
    const first = data.load();
    expect(await data.setRead(lead('x'), true)).toBe(false);
    await data.load();
    slow.resolve(leads([lead('viejo')]));
    await first;
    expect(data.items.value.map((l) => l.id)).toEqual(['nuevo']);
    expect(service.setRead).not.toHaveBeenCalled();
  });
});
