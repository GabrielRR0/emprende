import { parseSiteRoute, type StoreCatalogPage, StoreDeliveryQuote, StoreItemDetail, StoreOrderCreated, StoreOrderInput, StoreOrderView } from '@app/shared';

/** Error de la tienda con el codigo estable del API (`OUT_OF_STOCK`, `DUPLICATE_REFERENCE`...). */
export class StoreApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
    message: string,
    readonly line: number | null = null,
  ) {
    super(message);
  }
}

type Fetcher = typeof fetch;

/**
 * Donde esta /store-api para la pagina actual: en un sitio abierto por subdominio es "/store-api"; en un sitio abierto por
 * ruta (/s/<slug>/...) es "/s/<slug>/store-api", porque el servidor saca el sitio de la ruta. Sin navegador (SSR): "/store-api".
 */
export const storeApiBase = (pathname: string = typeof location === 'undefined' ? '/' : location.pathname): string => {
  const route = parseSiteRoute(pathname);
  return route ? `/s/${route.slug}/store-api` : '/store-api';
};

export const TURNSTILE_HEADER = 'x-turnstile-token';

/**
 * Cliente de la tienda. El navegador NUNCA llama al API: habla con /store-api de apps/sites (mismo origen, sin CORS ni
 * claves en el navegador), que reenvia al API con la clave del servidor y la IP del visitante.
 */
export function createStoreApi(fetcher: Fetcher = (...args) => fetch(...args), base = storeApiBase()) {
  async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    let res: Response;
    try {
      res = await fetcher(`${base}${path}`, { credentials: 'omit', ...init });
    } catch (error) {
      if ((error as Error).name === 'AbortError') throw error;
      throw new StoreApiError(0, 'NETWORK', 'Sin conexion');
    }
    if (res.status === 204) return undefined as T;
    const body = (await res.json().catch(() => null)) as { message?: unknown; code?: unknown; line?: unknown } | null;
    if (!res.ok) {
      const message = Array.isArray(body?.message) ? body.message.join(', ') : typeof body?.message === 'string' ? body.message : 'Error';
      throw new StoreApiError(res.status, typeof body?.code === 'string' ? body.code : null, message, typeof body?.line === 'number' ? body.line : null);
    }
    return body as T;
  }
  const json = (data: unknown, token?: string): RequestInit => ({
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { [TURNSTILE_HEADER]: token } : {}) },
    body: JSON.stringify(data),
  });
  const qs = (params: Record<string, string | number | undefined>) => {
    const query = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') query.set(k, String(v));
    const text = query.toString();
    return text ? `?${text}` : '';
  };
  return {
    catalog: (params: { page?: number; category?: string; kind?: string; q?: string }, signal?: AbortSignal) => call<StoreCatalogPage>(`/catalog${qs(params)}`, { signal }),
    item: (slug: string, signal?: AbortSignal) => call<StoreItemDetail>(`/catalog/items/${encodeURIComponent(slug)}`, { signal }),
    quote: (point: { lat: number; lng: number }, signal?: AbortSignal) => call<StoreDeliveryQuote>('/delivery/quote', { ...json(point), signal }),
    createOrder: (order: StoreOrderInput, turnstile?: string) => call<StoreOrderCreated>('/orders', json(order, turnstile)),
    order: (token: string, signal?: AbortSignal) => call<StoreOrderView>(`/orders/${encodeURIComponent(token)}`, { signal }),
    cancelOrder: (token: string) => call<StoreOrderView>(`/orders/${encodeURIComponent(token)}/cancel`, { method: 'POST' }),
    reportPayment: (token: string, form: FormData, turnstile?: string) =>
      call<StoreOrderView>(`/payments/${encodeURIComponent(token)}`, { method: 'POST', body: form, headers: turnstile ? { [TURNSTILE_HEADER]: turnstile } : undefined }),
    sendLead: (lead: { name: string; email?: string; phone?: string; message: string; locale: string }, turnstile?: string) => call<void>('/leads', json(lead, turnstile)),
  };
}

export type StoreApi = ReturnType<typeof createStoreApi>;

/**
 * Para pantallas que piden datos varias veces (filtros, paginas, busqueda): cada `run` cancela la peticion anterior y
 * descarta su resultado si llega tarde. Solo se pinta la respuesta de la ULTIMA peticion.
 */
export function createLatest() {
  let controller: AbortController | null = null;
  let sequence = 0;
  return {
    async run<T>(task: (signal: AbortSignal) => Promise<T>): Promise<{ stale: false; value: T } | { stale: true }> {
      controller?.abort();
      const mine = new AbortController();
      controller = mine;
      const id = ++sequence;
      try {
        const value = await task(mine.signal);
        return id === sequence ? { stale: false, value } : { stale: true };
      } catch (error) {
        if (id !== sequence || (error as Error).name === 'AbortError') return { stale: true };
        throw error;
      }
    },
    /** Al salir de la pagina o cerrar la pantalla: nada pendiente puede pintar despues. */
    cancel() {
      sequence++;
      controller?.abort();
      controller = null;
    },
  };
}
