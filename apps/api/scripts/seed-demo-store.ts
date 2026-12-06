/**
 * pnpm --filter @app/api seed:demo-store — datos FALSOS de una tienda para probar el panel y los sitios.
 *
 * Usa el propio API (login de tienda@demo.local, que crea `pnpm db:seed`), asi tambien prueba las reglas reales:
 * limites del plan, imagenes recodificadas, pedidos de invitado, aceptar y reportar un pago. Es idempotente: si el sitio
 * demo ya existe no lo vuelve a crear. SE NIEGA a correr contra un API que no sea local.
 *
 *   DEMO_API_URL  (por defecto http://localhost:3101)   APP_CLIENT_KEY_WEB / APP_CLIENT_KEY_SITES  (claves de desarrollo)
 */
import { deflateSync } from 'node:zlib';

const API = (process.env.DEMO_API_URL ?? 'http://localhost:3101').replace(/\/$/, '');
const WEB_KEY = process.env.APP_CLIENT_KEY_WEB ?? 'dev-web-client-key';
const SITES_KEY = process.env.APP_CLIENT_KEY_SITES ?? 'dev-sites-client-key';
const SLUG = 'dulce-hogar';
const HOST = `${SLUG}.localhost`;

if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(API)) {
  console.error(`[seed-demo-store] solo corre contra un API local, no contra ${API}`);
  process.exit(1);
}

type Json = Record<string, unknown>;
let token = '';

async function call<T = Json>(method: string, path: string, opts: { body?: unknown; form?: FormData; client?: 'web' | 'sites'; headers?: Record<string, string> } = {}): Promise<{ status: number; body: T }> {
  const client = opts.client ?? 'web';
  const res = await fetch(`${API}/api${path}`, {
    method,
    headers: {
      'x-app-client': client,
      'x-app-key': client === 'web' ? WEB_KEY : SITES_KEY,
      ...(client === 'web' && token ? { authorization: `Bearer ${token}` } : {}),
      ...(opts.body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...opts.headers,
    },
    body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
  });
  const body = (res.status === 204 ? null : await res.json().catch(() => null)) as T;
  return { status: res.status, body };
}

async function must<T = Json>(method: string, path: string, opts: Parameters<typeof call>[2] = {}, ok: number[] = [200, 201, 204]): Promise<T> {
  const res = await call<T>(method, path, opts);
  if (!ok.includes(res.status)) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}

/** PNG liso de un color (sin dependencias): sharp del API lo recodifica como cualquier foto real. */
function png(width: number, height: number, [r, g, b]: [number, number, number]): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const head = Buffer.alloc(4);
    head.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const tail = Buffer.alloc(4);
    tail.writeUInt32BE(crc(body));
    return Buffer.concat([head, body, tail]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // 8 bits por canal
  header[9] = 2; // RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: width }, () => [r, g, b]).flat())]);
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

async function upload(siteId: string, color: [number, number, number]): Promise<string> {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(png(640, 480, color))], { type: 'image/png' }), 'foto.png');
  return (await must<{ id: string }>('POST', `/sites/${siteId}/media`, { form })).id;
}

const PRODUCTS: Array<[string, string, number, [number, number, number]]> = [
  ['Torta de chocolate', 'Chocolate cake', 18000, [92, 51, 23]],
  ['Torta de frutilla', 'Strawberry cake', 17000, [224, 86, 112]],
  ['Cheesecake de maracuyá', 'Passion fruit cheesecake', 16500, [245, 190, 60]],
  ['Brownie (6 unidades)', 'Brownies (6 pack)', 9000, [70, 40, 30]],
  ['Galletas de avena', 'Oat cookies', 5500, [196, 154, 108]],
  ['Alfajores (12 unidades)', 'Alfajores (12 pack)', 11000, [240, 220, 180]],
  ['Pie de limón', 'Lemon pie', 14000, [250, 235, 110]],
  ['Muffins de arándano', 'Blueberry muffins', 7500, [90, 90, 160]],
  ['Pan de masa madre', 'Sourdough bread', 4500, [186, 140, 90]],
  ['Empanadas de pino (6)', 'Beef empanadas (6)', 8500, [210, 150, 80]],
  ['Kuchen de nuez', 'Walnut kuchen', 13000, [160, 110, 70]],
  ['Mermelada de mora', 'Blackberry jam', 3800, [70, 20, 60]],
];

async function main() {
  const login = await must<{ accessToken?: string; twoFactorRequired?: boolean }>('POST', '/auth/login', { body: { email: 'tienda@demo.local', password: 'Demo12345' } });
  if (!login.accessToken) throw new Error('tienda@demo.local pide segundo paso: no se puede sembrar con esa cuenta');
  token = login.accessToken;

  const mine = await must<{ items: Array<{ id: string; slug: string }> }>('GET', '/sites/mine');
  let siteId = mine.items.find((s) => s.slug === SLUG)?.id;
  if (siteId) {
    console.log(`El sitio ${SLUG} ya existe (${siteId}): no se vuelve a sembrar.`);
    return;
  }

  siteId = (await must<{ id: string }>('POST', '/sites', { body: { name: 'Dulce Hogar', slug: SLUG, category: 'productos', templateId: 'productos-vitrina', locales: ['es', 'en'] } })).id;
  await must('PATCH', `/sites/${siteId}`, { body: { storeTemplateId: 'tienda-vitrina' } });
  console.log(`Sitio creado: ${SLUG}`);

  const categories = await Promise.all(
    [['Tortas', 'Cakes'], ['Dulces', 'Sweets'], ['Salado', 'Savory']].map(async ([es, en]) => (await must<{ id: string }>('POST', `/sites/${siteId}/catalog/categories`, { body: { name: { es, en } } })).id),
  );
  const colors = PRODUCTS.map((p) => p[3]);
  const images = await Promise.all(colors.map((c) => upload(siteId!, c)));
  const items = PRODUCTS.map(([es, en, price], i) => ({
    name: { es, en },
    price,
    stock: i === 4 ? 0 : 20,
    featured: i < 4,
    categoryId: categories[i < 3 || i === 6 || i === 10 ? 0 : i === 8 || i === 9 ? 2 : 1],
    images: [images[i]],
    description: { es: `${es}, hecho en casa con ingredientes frescos.`, en: `${en}, homemade with fresh ingredients.` },
  }));
  const created = await must<{ items: Array<{ id: string; slug: string }> }>('POST', `/sites/${siteId}/catalog/items/bulk`, { body: { items } });
  console.log(`Productos creados: ${created.items.length}`);

  await must('POST', `/sites/${siteId}/locations/places`, { body: { name: { es: 'Taller Providencia', en: 'Providencia workshop' }, address: 'Av. Providencia 1234, Santiago', lat: -33.4262, lng: -70.6166, hours: { es: 'Lun a Sáb 10:00 a 19:00', en: 'Mon to Sat 10:00 to 19:00' }, phone: '+56912345678' } });
  await must('POST', `/sites/${siteId}/locations/zones`, { body: { name: { es: 'Santiago centro y oriente', en: 'Central and east Santiago' }, lat: -33.4372, lng: -70.6506, radiusKm: 7, fee: 2500, eta: { es: 'En el día', en: 'Same day' } } });
  const method = await must<{ id: string }>('POST', `/sites/${siteId}/payment-methods`, { body: { typeCode: 'bank_transfer', label: 'Cuenta RUT', data: { bank: 'Banco Estado', accountType: 'Vista', accountNumber: '12345678', holder: 'Dulce Hogar SpA', document: '76.123.456-7' } } });
  await must('POST', `/sites/${siteId}/publish`);

  // Pedidos de invitados, como los manda apps/sites (cliente `sites`, host del sitio, IP del visitante).
  const visitor = (n: number) => ({ client: 'sites' as const, headers: { 'x-visitor-ip': `203.0.113.${n}` } });
  const place = async (n: number, name: string, lines: Array<{ itemId: string; quantity: number }>, extra: Json = {}) =>
    must<{ number: number; token: string }>('POST', `/public/orders?host=${HOST}`, { ...visitor(n), body: { locale: 'es', customer: { name, phone: `+5691111${1000 + n}` }, lines, fulfillment: 'PICKUP', locationId: undefined, ...extra } }, [201]);
  const place1 = (await must<{ items: Array<{ id: string }> }>('GET', `/sites/${siteId}/locations/places`)).items[0]!.id;
  const [a, b, c] = created.items;
  await place(11, 'Camila Rojas', [{ itemId: a!.id, quantity: 1 }, { itemId: b!.id, quantity: 2 }], { locationId: place1 });
  const paid = await place(12, 'Matías Pérez', [{ itemId: c!.id, quantity: 1 }], { fulfillment: 'DELIVERY', delivery: { lat: -33.44, lng: -70.65, address: 'Calle Falsa 123, Santiago' } });
  await place(13, 'Valentina Soto', [{ itemId: created.items[3]!.id, quantity: 3 }], { locationId: place1 });

  // Un pedido aceptado con su reporte de pago, para ver el flujo completo.
  const orders = await must<{ items: Array<{ id: string; number: number }> }>('GET', `/sites/${siteId}/orders`);
  const toAccept = orders.items.find((o) => o.number === paid.number)!;
  await must('POST', `/sites/${siteId}/orders/${toAccept.id}/accept`, { body: {} });
  const view = await must<{ total: number }>('GET', `/public/orders/${paid.token}?host=${HOST}`, visitor(12));
  const form = new FormData();
  form.append('methodId', method.id);
  form.append('reference', 'TRF-0001');
  form.append('amount', String(view.total));
  form.append('paidOn', new Date().toISOString().slice(0, 10));
  form.append('file', new Blob([new Uint8Array(png(300, 400, [255, 255, 255]))], { type: 'image/png' }), 'comprobante.png');
  await must('POST', `/public/payments/${paid.token}?host=${HOST}`, { ...visitor(12), form });
  console.log('Pedidos creados: 3 (1 aceptado con reporte de pago pendiente de confirmar).');
  console.log(`Listo. Entra con tienda@demo.local / Demo12345 · sitio: http://${HOST}:4321`);
}

main().catch((error: Error) => {
  console.error(`[seed-demo-store] ${error.message}`);
  process.exit(1);
});
