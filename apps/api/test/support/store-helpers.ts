import { createSite, type Session } from './site-helpers';
import type { TestApp } from './test-app';

let visitor = 0;
/** IP de visitante distinta en cada llamada: el limite por IP de las escrituras no mezcla unos tests con otros. */
export const nextVisitorIp = () => `10.${Math.floor(++visitor / 250)}.${visitor % 250}.7`;

/** Peticion del servidor de sitios como un visitante nuevo; `host` va en la query como lo manda apps/sites. */
export const asVisitor = (t: TestApp, method: 'get' | 'post', url: string, host: string, ip = nextVisitorIp()) =>
  t.sites(method)(`${url}${url.includes('?') ? '&' : '?'}host=${encodeURIComponent(host)}`).set('x-visitor-ip', ip);

export const hostOf = (slug: string) => `${slug}.localhost:4321`;

/** Sitio publicado con la tienda encendida. Devuelve su id y su host. */
export async function storeSite(owner: Session, slug: string) {
  const siteId = await createSite(owner, slug);
  const patch = await owner.as('patch')(`/api/sites/${siteId}`).send({ storeTemplateId: 'tienda-a' });
  if (patch.status !== 200) throw new Error(`No se pudo encender la tienda: ${patch.status} ${JSON.stringify(patch.body)}`);
  await owner.as('post')(`/api/sites/${siteId}/publish`);
  return { siteId, host: hostOf(slug) };
}

export const itemBody = (n: number, extra: Record<string, unknown> = {}) => ({ name: { es: `Torta ${n}` }, price: 1000, ...extra });

/** Crea `count` productos con la carga masiva (de a 50 como maximo). */
export async function fillItems(owner: Session, siteId: string, count: number, extra: Record<string, unknown> = {}) {
  const items = Array.from({ length: count }, (_, i) => itemBody(i + 1, extra));
  const res = await owner.as('post')(`/api/sites/${siteId}/catalog/items/bulk`).send({ items });
  if (res.status !== 201) throw new Error(`No se pudo llenar el catalogo: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.items as Array<{ id: string; slug: string }>;
}

export const deliveryZone = (extra: Record<string, unknown> = {}) => ({ name: { es: 'Centro' }, lat: -33.4489, lng: -70.6693, radiusKm: 5, fee: 2500, ...extra });

export const BANK = { typeCode: 'bank_transfer', label: 'Cuenta Estado', data: { bank: 'Banco Estado', accountType: 'Corriente', accountNumber: '123456789', holder: 'Ana Perez', document: '11.111.111-1' } };

export const orderBody = (itemId: string, extra: Record<string, unknown> = {}) => ({
  locale: 'es',
  customer: { name: 'Comprador Uno', phone: '+56 9 1111 2222' },
  lines: [{ itemId, quantity: 1 }],
  fulfillment: 'PICKUP',
  ...extra,
});
