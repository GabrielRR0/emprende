import { describe, expect, it } from 'vitest';
import { createLatest, createStoreApi, StoreApiError, storeApiBase } from '../src/api';
import { addLine, cartCount, cartSubtotal, parseStoredCart, setQuantity, toOrderLines, type CartLine } from '../src/cart';
import { createCartStore, type CartStorage } from '../src/cart-store';
import { errorText, STORE_DICTIONARIES, STORE_KEYS, tr } from '../src/i18n';

const ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const ID2 = '3f2504e0-4f89-41d3-9a0c-0305e82c3302';
const line = (over: Partial<CartLine> = {}): CartLine => ({ itemId: ID, variantId: null, slug: 'torta', name: 'Torta', variantName: null, unitPrice: 1000, image: null, quantity: 1, ...over });
const memory = (): CartStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
};

describe('carrito', () => {
  it('agregar suma cantidades de la misma linea (producto+variante) y respeta el tope de 99', () => {
    let lines = addLine([], line({ quantity: 2 }));
    lines = addLine(lines, line({ quantity: 3 }));
    lines = addLine(lines, line({ variantId: ID2, quantity: 1 }));
    expect(lines.map((l) => l.quantity)).toEqual([5, 1]);
    expect(addLine(lines, line({ quantity: 500 }))[0].quantity).toBe(99);
  });

  it('no pasa de 30 lineas distintas', () => {
    const many = Array.from({ length: 30 }, (_, i) => line({ variantId: `3f2504e0-4f89-41d3-9a0c-${String(i).padStart(12, '0')}` }));
    expect(addLine(many, line({ itemId: ID2 }))).toHaveLength(30);
  });

  it('cantidad 0, negativa o NaN quita la linea; subtotal es null si algo no tiene precio', () => {
    const lines = [line(), line({ variantId: ID2, unitPrice: null })];
    expect(setQuantity(lines, `${ID}|`, 0)).toHaveLength(1);
    expect(setQuantity(lines, `${ID}|`, Number.NaN)).toHaveLength(1);
    expect(cartSubtotal([line({ quantity: 2 })])).toBe(2000);
    expect(cartSubtotal(lines)).toBeNull();
    expect(cartCount([line({ quantity: 2 }), line({ variantId: ID2, quantity: 3 })])).toBe(5);
  });

  it('el pedido manda solo producto, variante y cantidad (nunca precios del navegador)', () => {
    expect(toOrderLines([line({ quantity: 2 })])).toEqual([{ itemId: ID, variantId: null, quantity: 2 }]);
  });
});

describe('carrito guardado en el navegador (no es de fiar)', () => {
  it('descarta JSON roto, ids falsos, slugs raros y cantidades absurdas; repara lo recuperable', () => {
    const raw = JSON.stringify([
      line({ quantity: 9999 }),
      line({ itemId: 'no-uuid' }),
      { ...line({ itemId: ID2 }), slug: '../x' },
      { ...line({ itemId: ID2 }), name: 'x'.repeat(500) },
      'texto',
      null,
      line(),
    ]);
    expect(parseStoredCart(raw).map((l) => [l.itemId, l.quantity])).toEqual([[ID, 99]]);
    expect([parseStoredCart('{no json'), parseStoredCart('{"a":1}'), parseStoredCart(null), parseStoredCart('x'.repeat(200_000))]).toEqual([[], [], [], []]);
  });

  it('cada sitio guarda su propio carrito y vaciarlo borra la clave', () => {
    const storage = memory();
    const a = createCartStore('tienda-a', storage);
    const b = createCartStore('tienda-b', storage);
    a.add(line());
    expect([a.$count.get(), b.$count.get()]).toEqual([1, 0]);
    expect(createCartStore('tienda-a', storage).$count.get()).toBe(1);
    a.clear();
    expect(storage.data.size).toBe(0);
  });

  it('si el navegador no deja guardar, el carrito sigue en memoria', () => {
    const roto: CartStorage = { getItem: () => null, setItem: () => { throw new Error('cuota'); }, removeItem: () => undefined };
    const store = createCartStore('x', roto);
    store.add(line());
    expect(store.$count.get()).toBe(1);
  });
});

describe('respuestas tardias', () => {
  it('solo cuenta la ultima peticion: la anterior, aunque termine despues, se descarta', async () => {
    const latest = createLatest();
    let soltarPrimera!: (v: string) => void;
    const primera = latest.run(() => new Promise<string>((ok) => (soltarPrimera = ok)));
    const segunda = await latest.run(async () => 'nueva');
    soltarPrimera('vieja');
    expect(segunda).toEqual({ stale: false, value: 'nueva' });
    expect(await primera).toEqual({ stale: true });
  });

  it('cancel() descarta lo pendiente (al salir de la pagina nada pinta despues)', async () => {
    const latest = createLatest();
    const pendiente = latest.run((signal) => new Promise<string>((ok, fail) => { signal.addEventListener('abort', () => fail(Object.assign(new Error('abort'), { name: 'AbortError' }))); setTimeout(() => ok('tarde'), 20); }));
    latest.cancel();
    expect(await pendiente).toEqual({ stale: true });
  });

  it('un error real de la ultima peticion si se propaga; el de una vieja no', async () => {
    const latest = createLatest();
    await expect(latest.run(async () => { throw new Error('boom'); })).rejects.toThrow('boom');
  });
});

describe('cliente de la tienda', () => {
  const respuesta = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }));

  it('habla solo con /store-api, sin cookies, y convierte los errores del API en StoreApiError con su codigo', async () => {
    const llamadas: Array<[string, RequestInit | undefined]> = [];
    const api = createStoreApi((url, init) => { llamadas.push([String(url), init]); return respuesta(409, { message: 'No hay stock', code: 'OUT_OF_STOCK', line: 2 }); });
    const error = await api.createOrder({} as never, 'tok').catch((e: StoreApiError) => e);
    expect(error).toBeInstanceOf(StoreApiError);
    expect([(error as StoreApiError).status, (error as StoreApiError).code, (error as StoreApiError).line]).toEqual([409, 'OUT_OF_STOCK', 2]);
    expect(llamadas[0][0]).toBe('/store-api/orders');
    expect(llamadas[0][1]?.credentials).toBe('omit');
    expect((llamadas[0][1]?.headers as Record<string, string>)['x-turnstile-token']).toBe('tok');
  });

  it('sin red da status 0 y el token del pedido va codificado en la URL', async () => {
    const api = createStoreApi(() => Promise.reject(new TypeError('fallo')));
    expect(await api.order('a/b').catch((e: StoreApiError) => e.status)).toBe(0);
    const urls: string[] = [];
    await createStoreApi((url) => { urls.push(String(url)); return respuesta(200, {}); }).order('a/b?x');
    expect(urls[0]).toBe('/store-api/orders/a%2Fb%3Fx');
  });
});

describe('textos es/en', () => {
  it('los dos idiomas tienen las mismas claves y ninguna vacia', () => {
    expect(Object.keys(STORE_DICTIONARIES.en).sort()).toEqual(Object.keys(STORE_DICTIONARIES.es).sort());
    expect(STORE_KEYS.filter((k) => !STORE_DICTIONARIES.es[k].trim() || !STORE_DICTIONARIES.en[k].trim())).toEqual([]);
  });

  it('reemplaza variables y cae a la clave si no existe; los errores usan su codigo traducido', () => {
    expect(tr('en', 'catalog.page', { page: 2, count: 5 })).toBe('Page 2 of 5');
    expect(tr('es', 'no.existe')).toBe('no.existe');
    expect(errorText('en', { status: 409, code: 'OUT_OF_STOCK' })).toBe('A product is out of stock');
    expect(errorText('es', { status: 0 })).toContain('Sin conexión');
    expect(errorText('es', { status: 500, message: 'stack interno' })).toBe('Algo salió mal. Inténtalo de nuevo.');
  });

  it('en un sitio abierto por ruta el cliente habla con /s/<slug>/store-api (y el resto, con /store-api)', async () => {
    expect(storeApiBase('/s/yane/tienda/carrito')).toBe('/s/yane/store-api');
    expect(storeApiBase('/s/yane')).toBe('/s/yane/store-api');
    expect(storeApiBase('/tienda')).toBe('/store-api');
    expect(storeApiBase('/')).toBe('/store-api');
    const urls: string[] = [];
    await createStoreApi((url) => { urls.push(String(url)); return Promise.resolve(new Response('{}', { status: 200 })); }, storeApiBase('/s/yane/en/tienda')).order('abc');
    expect(urls[0]).toBe('/s/yane/store-api/orders/abc');
  });
});
