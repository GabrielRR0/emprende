import { atom, computed } from 'nanostores';
import { addLine, cartCount, cartSubtotal, parseStoredCart, setQuantity, type CartLine } from './cart';

/** Lo minimo de localStorage que se usa (asi los tests pasan uno falso). */
export interface CartStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const keyOf = (slug: string) => `store-cart:${slug}`;

/**
 * Carrito de UN sitio, compartido por todas las islas de la pagina y guardado en el navegador. Cada sitio tiene el suyo
 * (la clave lleva el slug): un comprador con dos tiendas no mezcla pedidos. Se sincroniza entre pestanas.
 */
export function createCartStore(slug: string, storage: CartStorage | null) {
  const $lines = atom<CartLine[]>(storage ? parseStoredCart(storage.getItem(keyOf(slug))) : []);
  const save = (lines: CartLine[]) => {
    $lines.set(lines);
    try {
      if (!storage) return;
      if (lines.length === 0) storage.removeItem(keyOf(slug));
      else storage.setItem(keyOf(slug), JSON.stringify(lines));
    } catch {
      // Sin espacio o navegacion privada: el carrito sigue funcionando en memoria.
    }
  };
  return {
    $lines,
    $count: computed($lines, cartCount),
    $subtotal: computed($lines, cartSubtotal),
    add: (line: CartLine) => save(addLine($lines.get(), line)),
    setQuantity: (key: string, quantity: number) => save(setQuantity($lines.get(), key, quantity)),
    remove: (key: string) => save(setQuantity($lines.get(), key, 0)),
    clear: () => save([]),
    /** Otra pestana cambio el carrito: se vuelve a leer. */
    reload: () => $lines.set(storage ? parseStoredCart(storage.getItem(keyOf(slug))) : []),
    storageKey: keyOf(slug),
  };
}

export type CartStore = ReturnType<typeof createCartStore>;

const stores = new Map<string, CartStore>();

/** El carrito de la pagina (uno por slug, en el navegador). Usar solo en el cliente. */
export function cartFor(slug: string): CartStore {
  let store = stores.get(slug);
  if (!store) {
    const storage = typeof localStorage === 'undefined' ? null : localStorage;
    store = createCartStore(slug, storage);
    stores.set(slug, store);
    if (typeof window !== 'undefined') window.addEventListener('storage', (e) => e.key === store?.storageKey && store.reload());
  }
  return store;
}
