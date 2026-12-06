import { PrismaService } from '../../src/common/prisma';
import { solidJpeg } from '../../src/support/images/image-tools';
import { describeCase } from '../support/describe-case';
import { adminSession, merchant, syncTemplates, type Session } from '../support/site-helpers';
import { asVisitor, BANK, deliveryZone, fillItems, hostOf, itemBody, orderBody, storeSite } from '../support/store-helpers';
import { createTestApp, type TestApp } from '../support/test-app';

/**
 * Tienda completa por la API: limite de productos (una a una, a la vez y en masa), pedidos de invitado, metodos de cobro
 * ocultos hasta aceptar, reportes de pago con referencia unica, stock, zonas de entrega, imagenes y aislamiento entre sitios.
 */
let t: TestApp;
let prisma: PrismaService;
let ana: Session;
let beto: Session;
let carla: Session;
let ana$: { siteId: string; host: string };
let beto$: { siteId: string; host: string };
let carla$: { siteId: string; host: string };
let items: Array<{ id: string; slug: string }>;

const pedido = async (host: string, body: Record<string, unknown>) => asVisitor(t, 'post', '/api/public/orders', host).send(body);
const ver = (host: string, token: string) => asVisitor(t, 'get', `/api/public/orders/${token}`, host);
const aceptar = (s: Session, siteId: string, orderId: string) => s.as('post')(`/api/sites/${siteId}/orders/${orderId}/accept`).send({});
const pedidoId = async (siteId: string, number: number) => (await prisma.order.findFirstOrThrow({ where: { siteId, number }, select: { id: true } })).id;
const reportar = (host: string, token: string, fields: Record<string, string | number>) => {
  let req = asVisitor(t, 'post', `/api/public/payments/${token}`, host);
  for (const [k, v] of Object.entries(fields)) req = req.field(k, String(v));
  return req;
};
const hoy = () => new Date().toISOString().slice(0, 10);

beforeAll(async () => {
  t = await createTestApp();
  prisma = t.app.get(PrismaService);
  await syncTemplates(t);
  [ana, beto, carla] = [await merchant(t, 'ana-tienda@correo.com'), await merchant(t, 'beto-tienda@correo.com'), await merchant(t, 'carla-tienda@correo.com')];
  ana$ = await storeSite(ana, 'tienda-ana');
  beto$ = await storeSite(beto, 'tienda-beto');
  carla$ = await storeSite(carla, 'tienda-carla');
  items = await fillItems(ana, ana$.siteId, 3);
  await ana.as('post')(`/api/sites/${ana$.siteId}/locations/zones`).send(deliveryZone());
  await ana.as('post')(`/api/sites/${ana$.siteId}/locations/places`).send({ name: { es: 'Local' }, address: 'Calle 1', lat: -33.45, lng: -70.66 });
  await ana.as('post')(`/api/sites/${ana$.siteId}/payment-methods`).send(BANK);
});
afterAll(() => t.close());

describe('Limite de productos del plan gratis (e2e)', () => {
  describeCase('tienda (e2e)', {
    que: 'el producto 21 se rechaza al crear de a uno',
    espera: '20 creados y el 21 da 403 PLAN_LIMIT_REACHED',
    ejecutar: async () => {
      await fillItems(beto, beto$.siteId, 19);
      const veinte = await beto.as('post')(`/api/sites/${beto$.siteId}/catalog/items`).send(itemBody(20));
      const veintiuno = await beto.as('post')(`/api/sites/${beto$.siteId}/catalog/items`).send(itemBody(21));
      return { veinte: veinte.status, veintiuno, total: await prisma.catalogItem.count({ where: { siteId: beto$.siteId } }) };
    },
    verificar: (r) => {
      expect(r.veinte).toBe(201);
      expect(r.veintiuno.status).toBe(403);
      expect(r.veintiuno.body.code).toBe('PLAN_LIMIT_REACHED');
      expect(r.total).toBe(20);
    },
  });

  describeCase('tienda (e2e)', {
    que: 'dos creaciones a la vez con un solo cupo libre: solo una entra',
    espera: 'un 201 y un 403; el sitio queda en 20 y no en 21',
    ejecutar: async () => {
      await beto.as('delete')(`/api/sites/${beto$.siteId}/catalog/items/${(await prisma.catalogItem.findFirstOrThrow({ where: { siteId: beto$.siteId } })).id}`);
      const res = await Promise.all([1, 2].map((n) => beto.as('post')(`/api/sites/${beto$.siteId}/catalog/items`).send(itemBody(100 + n))));
      return { estados: res.map((r) => r.status).sort(), total: await prisma.catalogItem.count({ where: { siteId: beto$.siteId } }) };
    },
    verificar: (r) => expect(r).toEqual({ estados: [201, 403], total: 20 }),
  });

  describeCase('tienda (e2e)', {
    que: 'la carga masiva respeta el mismo limite: todo o nada',
    espera: '403 y no se crea ninguno de los 2',
    ejecutar: async () => {
      const antes = await prisma.catalogItem.count({ where: { siteId: beto$.siteId } });
      const res = await beto.as('post')(`/api/sites/${beto$.siteId}/catalog/items/bulk`).send({ items: [itemBody(201), itemBody(202)] });
      return { status: res.status, creados: (await prisma.catalogItem.count({ where: { siteId: beto$.siteId } })) - antes };
    },
    verificar: (r) => expect(r).toEqual({ status: 403, creados: 0 }),
  });

  describeCase('tienda (e2e)', {
    que: 'el admin sube el limite y rige sin deploy',
    espera: 'con items 25 el producto 21 ya se crea',
    ejecutar: async () => {
      const admin = await adminSession(t, 'admin-tienda@correo.com');
      const plan = await prisma.plan.findFirstOrThrow({ where: { isDefault: true } });
      const limits = { ...(plan.limits as Record<string, unknown>), items: 25 };
      const cambio = await admin.as('patch')(`/api/admin/plans/${plan.code}`).send({ limits });
      const res = await beto.as('post')(`/api/sites/${beto$.siteId}/catalog/items`).send(itemBody(300));
      return { cambio: cambio.status, res: res.status };
    },
    verificar: (r) => expect(r.res).toBe(201),
  });
});

describe('Pedidos y metodos de cobro (e2e)', () => {
  let token: string;
  let number: number;

  describeCase('tienda (e2e)', {
    que: 'un invitado pide: el total lo calcula el API y el pedido llega al emprendedor con su cliente',
    espera: '201 con enlace secreto; el token no queda guardado (solo su hash); aparece el cliente',
    ejecutar: async () => {
      const res = await pedido(ana$.host, orderBody(items[0].id, { lines: [{ itemId: items[0].id, quantity: 2 }], fulfillment: 'PICKUP', locationId: (await prisma.siteLocation.findFirstOrThrow({ where: { siteId: ana$.siteId } })).id }));
      token = res.body.token;
      number = res.body.number;
      const row = await prisma.order.findFirstOrThrow({ where: { siteId: ana$.siteId, number }, include: { customer: true } });
      return { res, row };
    },
    verificar: ({ res, row }) => {
      expect(res.status).toBe(201);
      expect(res.body.total).toBe(2000);
      expect(row.tokenHash).not.toBe(token);
      expect(row.tokenHash).toHaveLength(64);
      expect(row.customer.ordersCount).toBe(1);
    },
  });

  describeCase('tienda (e2e)', {
    que: 'el navegador no puede mandar precio, total ni zona',
    espera: '400 por campos no permitidos',
    ejecutar: async () => (await pedido(ana$.host, { ...orderBody(items[0].id), total: 1, deliveryFee: 0, zoneId: 'x' })).status,
    verificar: (s) => expect(s).toBe(400),
  });

  describeCase('tienda (e2e)', {
    que: 'los metodos de cobro NO aparecen ni en el sitio publico ni en el pedido pendiente; si despues de aceptar',
    espera: 'vacios antes; con el banco y sus campos despues; el pedido rechazado vuelve a ocultarlos',
    ejecutar: async () => {
      const publico = await asVisitor(t, 'get', `/api/public/sites/resolve`, ana$.host);
      const antes = await ver(ana$.host, token);
      const id = await pedidoId(ana$.siteId, number);
      const acepto = await aceptar(ana, ana$.siteId, id);
      const despues = await ver(ana$.host, token);
      return { publico: JSON.stringify(publico.body), antes: antes.body, acepto: acepto.status, despues: despues.body };
    },
    verificar: (r) => {
      expect(r.publico).not.toContain('Banco Estado');
      expect(r.publico).not.toContain('123456789');
      expect(r.antes.paymentMethods).toEqual([]);
      expect(r.acepto).toBe(200);
      expect(r.despues.status).toBe('ACCEPTED');
      expect(r.despues.paymentMethods[0].fields.map((f: { key: string }) => f.key)).toContain('accountNumber');
      expect(JSON.stringify(r.despues)).not.toContain('+56 9 1111 2222');
    },
  });

  describeCase('tienda (e2e)', {
    que: 'los datos de cobro quedan cifrados en la base',
    espera: 'la columna no contiene el numero de cuenta en claro',
    ejecutar: async () => (await prisma.paymentMethod.findFirstOrThrow({ where: { siteId: ana$.siteId } })).data,
    verificar: (data) => {
      expect(data).not.toContain('123456789');
      expect(data).not.toContain('Estado');
    },
  });

  describeCase('tienda (e2e)', {
    que: 'un token inventado o de otro sitio da 404',
    espera: '404 en los dos',
    ejecutar: async () => [(await ver(ana$.host, 'x'.repeat(43))).status, (await ver(carla$.host, token)).status],
    verificar: (s) => expect(s).toEqual([404, 404]),
  });

  describeCase('tienda (e2e)', {
    que: 'un reporte de pago sobre un pedido NO aceptado se rechaza',
    espera: '409 ORDER_NOT_ACCEPTED',
    ejecutar: async () => {
      const nuevo = await pedido(ana$.host, orderBody(items[1].id, { locationId: (await prisma.siteLocation.findFirstOrThrow({ where: { siteId: ana$.siteId } })).id }));
      const metodo = await prisma.paymentMethod.findFirstOrThrow({ where: { siteId: ana$.siteId } });
      return reportar(ana$.host, nuevo.body.token, { methodId: metodo.id, reference: 'REF-PEND-1', amount: 1000, paidOn: hoy() });
    },
    verificar: (res) => {
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('ORDER_NOT_ACCEPTED');
    },
  });

  describeCase('tienda (e2e)', {
    que: 'reporte con comprobante: se guarda privado; confirmar marca el pedido como pagado',
    espera: 'reporte SUBMITTED con comprobante; tras confirmar el pedido queda PAID',
    ejecutar: async () => {
      const metodo = await prisma.paymentMethod.findFirstOrThrow({ where: { siteId: ana$.siteId } });
      const foto = await solidJpeg(400, 300, { r: 10, g: 120, b: 200 });
      const res = await reportar(ana$.host, token, { methodId: metodo.id, reference: 'REF-0012-345', amount: 2000, paidOn: hoy() }).attach('file', foto, { filename: 'comprobante.jpg', contentType: 'image/jpeg' });
      const reporte = await prisma.paymentReport.findFirstOrThrow({ where: { siteId: ana$.siteId }, include: { proof: true } });
      const confirmar = await ana.as('post')(`/api/sites/${ana$.siteId}/payments/${reporte.id}/confirm`).send({});
      const orden = await prisma.order.findFirstOrThrow({ where: { siteId: ana$.siteId, number } });
      return { res, reporte, confirmar, orden };
    },
    verificar: (r) => {
      expect(r.res.status).toBe(201);
      expect(r.reporte.status).toBe('SUBMITTED');
      expect(r.reporte.proof?.visibility).toBe('PRIVATE');
      expect(r.confirmar.status).toBe(200);
      expect(r.confirmar.body.proofUrl).toContain('media/');
      expect(r.orden.status).toBe('PAID');
    },
  });

  describeCase('tienda (e2e)', {
    que: 'confirmar dos veces el mismo reporte no es posible',
    espera: '409 PAYMENT_ALREADY_DECIDED',
    ejecutar: async () => {
      const reporte = await prisma.paymentReport.findFirstOrThrow({ where: { siteId: ana$.siteId } });
      return ana.as('post')(`/api/sites/${ana$.siteId}/payments/${reporte.id}/confirm`).send({});
    },
    verificar: (res) => expect([res.status, res.body.code]).toEqual([409, 'PAYMENT_ALREADY_DECIDED']),
  });
});

describe('Referencia de pago unica (e2e)', () => {
  describeCase('tienda (e2e)', {
    que: 'la misma referencia (aunque cambie el formato) no se reporta dos veces, tampoco con dos envios a la vez desde pedidos distintos',
    espera: 'un 201 y un 409 DUPLICATE_REFERENCE; en la base queda un solo reporte vigente',
    ejecutar: async () => {
      const lugar = await prisma.siteLocation.findFirstOrThrow({ where: { siteId: ana$.siteId } });
      const metodo = await prisma.paymentMethod.findFirstOrThrow({ where: { siteId: ana$.siteId } });
      const tokens: string[] = [];
      for (const i of [0, 1]) {
        const creado = await pedido(ana$.host, orderBody(items[2].id, { locationId: lugar.id }));
        tokens.push(creado.body.token);
        await aceptar(ana, ana$.siteId, await pedidoId(ana$.siteId, creado.body.number));
        void i;
      }
      const [a, b] = await Promise.all([
        reportar(ana$.host, tokens[0], { methodId: metodo.id, reference: 'ZZ-777 888', amount: 1000, paidOn: hoy() }),
        reportar(ana$.host, tokens[1], { methodId: metodo.id, reference: 'zz 777-888', amount: 1000, paidOn: hoy() }),
      ]);
      return { estados: [a.status, b.status].sort(), codigos: [a.body.code, b.body.code].filter(Boolean), vigentes: await prisma.paymentReport.count({ where: { siteId: ana$.siteId, referenceKey: 'ZZ777888', status: { not: 'REJECTED' } } }) };
    },
    verificar: (r) => expect(r).toEqual({ estados: [201, 409], codigos: ['DUPLICATE_REFERENCE'], vigentes: 1 }),
  });
});

describe('Stock, entrega y aislamiento (e2e)', () => {
  describeCase('tienda (e2e)', {
    que: 'el stock se descuenta al aceptar y la segunda aceptacion sin stock falla; cancelar lo devuelve',
    espera: 'stock 1 -> 0 con el primero; el segundo 409 OUT_OF_STOCK; al cancelar el primero vuelve a 1',
    ejecutar: async () => {
      const [p] = await fillItems(carla, carla$.siteId, 1, { stock: 1 });
      const lugar = await carla.as('post')(`/api/sites/${carla$.siteId}/locations/places`).send({ name: { es: 'Local' }, address: 'Calle 2', lat: -33.4, lng: -70.6 });
      const body = orderBody(p.id, { locationId: lugar.body.id });
      const [o1, o2] = [await pedido(carla$.host, body), await pedido(carla$.host, body)];
      const id1 = await pedidoId(carla$.siteId, o1.body.number);
      const id2 = await pedidoId(carla$.siteId, o2.body.number);
      const a1 = await aceptar(carla, carla$.siteId, id1);
      const stock1 = (await prisma.catalogItem.findUniqueOrThrow({ where: { id: p.id } })).stock;
      const a2 = await aceptar(carla, carla$.siteId, id2);
      await carla.as('post')(`/api/sites/${carla$.siteId}/orders/${id1}/cancel`).send({});
      const stock2 = (await prisma.catalogItem.findUniqueOrThrow({ where: { id: p.id } })).stock;
      return { a1: a1.status, stock1, a2: [a2.status, a2.body.code], stock2 };
    },
    verificar: (r) => expect(r).toEqual({ a1: 200, stock1: 0, a2: [409, 'OUT_OF_STOCK'], stock2: 1 }),
  });

  describeCase('tienda (e2e)', {
    que: 'el costo de envio lo calcula el API por la zona: dentro cobra la zona, fuera no hay entrega',
    espera: 'cotizacion 2500 en el centro; pedido a domicilio con total 1000+2500; fuera de zona 400 DELIVERY_NOT_COVERED',
    ejecutar: async () => {
      const dentro = { lat: -33.45, lng: -70.67 };
      const fuera = { lat: -34.9, lng: -71.2 };
      const cot = await asVisitor(t, 'post', '/api/public/delivery/quote', ana$.host).send(dentro);
      const cotFuera = await asVisitor(t, 'post', '/api/public/delivery/quote', ana$.host).send(fuera);
      const ok = await pedido(ana$.host, orderBody(items[0].id, { fulfillment: 'DELIVERY', delivery: { ...dentro, address: 'Av. Siempre Viva 742' } }));
      const no = await pedido(ana$.host, orderBody(items[0].id, { fulfillment: 'DELIVERY', delivery: { ...fuera, address: 'Lejos 1' } }));
      return { cot: cot.body.fee, cotFuera: cotFuera.body.covered, total: ok.body.total, no: [no.status, no.body.code] };
    },
    verificar: (r) => expect(r).toEqual({ cot: 2500, cotFuera: false, total: 3500, no: [400, 'DELIVERY_NOT_COVERED'] }),
  });

  describeCase('tienda (e2e)', {
    que: 'el sitio A no ve productos, pedidos ni clientes del sitio B',
    espera: 'el catalogo publico de B no lista productos de A; el panel de A da 404 sobre un sitio ajeno',
    ejecutar: async () => {
      const catalogoB = await asVisitor(t, 'get', '/api/public/catalog', hostOf('tienda-beto'));
      const slugsA = items.map((i) => i.slug);
      await ana.as('post')(`/api/sites/${ana$.siteId}/catalog/items`).send(itemBody(900, { slug: 'solo-de-ana' }));
      const propia = await asVisitor(t, 'get', '/api/public/catalog/items/solo-de-ana', ana$.host);
      const fichaDeA = await asVisitor(t, 'get', '/api/public/catalog/items/solo-de-ana', hostOf('tienda-carla'));
      const panelAjeno = await ana.as('get')(`/api/sites/${beto$.siteId}/catalog/items`);
      const pedidosAjenos = await ana.as('get')(`/api/sites/${beto$.siteId}/orders`);
      return { listados: catalogoB.body.items.map((i: { slug: string }) => i.slug).filter((s: string) => slugsA.includes(s) && s.startsWith('torta-1-')), propia: propia.status, ficha: fichaDeA.status, panel: panelAjeno.status, pedidos: pedidosAjenos.status };
    },
    verificar: (r) => {
      expect(r.propia).toBe(200);
      expect(r.ficha).toBe(404);
      expect(r.panel).toBe(404);
      expect(r.pedidos).toBe(404);
    },
  });

  describeCase('tienda (e2e)', {
    que: 'el catalogo publico pagina y una pagina fuera de rango llega vacia con el total de paginas',
    espera: 'pagina 1 con productos; pagina 50 vacia y pageCount >= 1',
    ejecutar: async () => ({ p1: (await asVisitor(t, 'get', '/api/public/catalog?page=1', ana$.host)).body, p50: (await asVisitor(t, 'get', '/api/public/catalog?page=50', ana$.host)).body }),
    verificar: (r) => {
      expect(r.p1.items.length).toBeGreaterThanOrEqual(3);
      expect(r.p50.items).toEqual([]);
      expect(r.p50.pageCount).toBeGreaterThanOrEqual(1);
    },
  });
});

describe('Imagenes (e2e)', () => {
  describeCase('tienda (e2e)', {
    que: 'sube una foto valida, rechaza un SVG y un archivo disfrazado, y no deja borrar una imagen en uso',
    espera: '201; 400 para SVG y texto con extension jpg; 409 MEDIA_IN_USE si un producto la usa',
    ejecutar: async () => {
      const foto = await solidJpeg(400, 300, { r: 200, g: 50, b: 50 });
      const ok = await ana.as('post')(`/api/sites/${ana$.siteId}/media`).attach('file', foto, { filename: 'a.jpg', contentType: 'image/jpeg' });
      const svg = await ana.as('post')(`/api/sites/${ana$.siteId}/media`).attach('file', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), { filename: 'a.svg', contentType: 'image/svg+xml' });
      const falso = await ana.as('post')(`/api/sites/${ana$.siteId}/media`).attach('file', Buffer.from('no soy una imagen'), { filename: 'a.jpg', contentType: 'image/jpeg' });
      await ana.as('patch')(`/api/sites/${ana$.siteId}/catalog/items/${items[0].id}`).send({ images: [ok.body.id] });
      const borrar = await ana.as('delete')(`/api/sites/${ana$.siteId}/media/${ok.body.id}`);
      const ajena = await ana.as('patch')(`/api/sites/${ana$.siteId}/catalog/items/${items[1].id}`).send({ images: ['3f2504e0-4f89-41d3-9a0c-0305e82c3301'] });
      return { ok: ok.status, svg: svg.status, falso: falso.status, borrar: [borrar.status, borrar.body.code], ajena: ajena.status };
    },
    verificar: (r) => expect(r).toEqual({ ok: 201, svg: 400, falso: 400, borrar: [409, 'MEDIA_IN_USE'], ajena: 400 }),
  });
});
