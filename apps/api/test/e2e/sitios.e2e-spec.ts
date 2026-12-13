import { auditLogs } from '../support/auth-helpers';
import { describeCase } from '../support/describe-case';
import { merchant, siteBody, syncTemplates, type Session } from '../support/site-helpers';
import { createTestApp, type TestApp } from '../support/test-app';

/** Sitios del emprendedor: crear, limite del plan gratis (1 sitio), slugs, plantillas y pertenencia. */
let t: TestApp;
let ana: Session;
let anaSite: string;

beforeAll(async () => {
  t = await createTestApp();
  await syncTemplates(t);
  ana = await merchant(t, 'ana@correo.com');
});
afterAll(() => t.close());

describe('Sitios (e2e)', () => {
  describeCase('sitios (e2e)', {
    que: 'revisar slugs: reservado, mal escrito, libre (en minusculas)',
    espera: 'admin y "mi tienda" no disponibles con su motivo; "Yane-Creativa" libre como "yane-creativa"',
    ejecutar: async () => {
      const ver = async (slug: string) => (await ana.as('get')(`/api/sites/slug-check?slug=${encodeURIComponent(slug)}`)).body;
      return [await ver('admin'), await ver('mi tienda'), await ver('Yane-Creativa')];
    },
    verificar: ([reservado, malo, libre]) => {
      expect(reservado).toMatchObject({ available: false, problem: 'Ese nombre esta reservado' });
      expect(malo.available).toBe(false);
      // La direccion que tendria sale del modo del admin (por defecto, por ruta).
      expect(libre).toEqual({ slug: 'yane-creativa', available: true, problem: null, url: 'http://localhost:4321/s/yane-creativa' });
    },
  });

  describeCase('sitios (e2e)', {
    que: 'crear un sitio con el plan gratis',
    espera: '201, borrador, plan free, direccion por ruta (el modo por defecto) y tema por defecto',
    ejecutar: async () => {
      const res = await ana.as('post')('/api/sites').send(siteBody('Ana-Estudio', { locales: ['es', 'en'] }));
      anaSite = res.body.id;
      return res;
    },
    verificar: (res) => {
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        slug: 'ana-estudio',
        status: 'DRAFT',
        suspended: false,
        url: 'http://localhost:4321/s/ana-estudio',
        plan: { code: 'free' },
        locales: ['es', 'en'],
        theme: { font: 'system' },
      });
    },
  });

  describeCase('sitios (e2e)', {
    que: 'el plan gratis permite 1 sitio por cuenta',
    espera: 'el segundo sitio responde 403 PLAN_LIMIT_REACHED (sites)',
    ejecutar: async () => {
      const res = await ana.as('post')('/api/sites').send(siteBody('ana-dos'));
      return { status: res.status, body: res.body };
    },
    verificar: ({ status, body }) => {
      expect(status).toBe(403);
      expect(body).toMatchObject({ code: 'PLAN_LIMIT_REACHED', limit: 'sites', max: 1 });
    },
  });

  describeCase('sitios (e2e)', {
    que: 'dos creaciones a la vez de la misma cuenta no pasan el limite',
    espera: 'una 201 y otra 403; en la base queda un solo sitio de esa cuenta',
    ejecutar: async () => {
      const bea = await merchant(t, 'bea@correo.com');
      const [a, b] = await Promise.all([bea.as('post')('/api/sites').send(siteBody('bea-uno')), bea.as('post')('/api/sites').send(siteBody('bea-dos'))]);
      return { estados: [a.status, b.status].sort(), enBase: await t.prisma.site.count({ where: { ownerId: bea.userId } }) };
    },
    verificar: ({ estados, enBase }) => {
      expect(estados).toEqual([201, 403]);
      expect(enBase).toBe(1);
    },
  });

  describeCase('sitios (e2e)', {
    que: 'dos cuentas piden el mismo slug a la vez',
    espera: 'una 201 y otra 409 SLUG_TAKEN; un solo sitio con ese slug',
    ejecutar: async () => {
      const [c, d] = await Promise.all([merchant(t, 'carla@correo.com'), merchant(t, 'dani@correo.com')]);
      const [a, b] = await Promise.all([c.as('post')('/api/sites').send(siteBody('mismo-nombre')), d.as('post')('/api/sites').send(siteBody('mismo-nombre'))]);
      return { estados: [a.status, b.status].sort(), codigo: [a, b].find((r) => r.status === 409)?.body.code, enBase: await t.prisma.site.count({ where: { slug: 'mismo-nombre' } }) };
    },
    verificar: ({ estados, codigo, enBase }) => {
      expect(estados).toEqual([201, 409]);
      expect(codigo).toBe('SLUG_TAKEN');
      expect(enBase).toBe(1);
    },
  });

  describeCase('sitios (e2e)', {
    que: 'no se puede crear con un slug reservado, una plantilla de pago, una plantilla de otra categoria ni mandando el dueno',
    espera: '400 en los cuatro casos (ownerId no se acepta: el dueno sale del token)',
    ejecutar: async () => {
      const eva = await merchant(t, 'eva@correo.com');
      const crear = async (body: object) => {
        const res = await eva.as('post')('/api/sites').send(body);
        return [res.status, res.body.code ?? null];
      };
      return [
        await crear(siteBody('www')),
        await crear(siteBody('eva-pro', { templateId: 'servicios-pro' })),
        await crear(siteBody('eva-local', { category: 'local' })),
        await crear(siteBody('eva-dueno', { ownerId: ana.userId })),
      ];
    },
    verificar: (r) => expect(r).toEqual([[400, null], [400, 'TEMPLATE_NEEDS_PLAN'], [400, null], [400, null]]),
  });

  describeCase('sitios (e2e)', {
    que: 'otro emprendedor no puede ver ni editar el sitio de Ana',
    espera: '404 al ver y al editar (no se confirma que existe) y queda access.denied en la auditoria',
    ejecutar: async () => {
      const intruso = await merchant(t, 'intruso@correo.com');
      const ver = await intruso.as('get')(`/api/sites/${anaSite}`);
      const editar = await intruso.as('patch')(`/api/sites/${anaSite}`).send({ name: 'Robado' });
      const negados = await auditLogs(t, { where: { action: 'access.denied', userId: intruso.userId, resourceId: anaSite } });
      return { ver: ver.status, editar: editar.status, negados: negados.length };
    },
    verificar: ({ ver, editar, negados }) => {
      expect([ver, editar]).toEqual([404, 404]);
      expect(negados).toBe(2);
    },
  });

  describeCase('sitios (e2e)', {
    que: 'editar tema, nombre y plantilla (misma categoria); un color invalido se rechaza',
    espera: 'color malo 400; cambios validos 200 con la version subida',
    ejecutar: async () => {
      const malo = await ana.as('patch')(`/api/sites/${anaSite}`).send({ theme: { primary: 'red', accent: '#000000', font: 'system' } });
      const bueno = await ana.as('patch')(`/api/sites/${anaSite}`).send({ name: 'Ana Estudio', templateId: 'servicios-b', theme: { primary: '#112233', accent: '#445566', font: 'serif' } });
      return { malo: malo.status, bueno };
    },
    verificar: ({ malo, bueno }) => {
      expect(malo).toBe(400);
      expect(bueno.status).toBe(200);
      expect(bueno.body).toMatchObject({ name: 'Ana Estudio', templateId: 'servicios-b', theme: { primary: '#112233', font: 'serif' }, version: 2 });
    },
  });

  describeCase('sitios (e2e)', {
    que: 'elegir la animacion entre paginas sin pisar el color (y al reves): el tema se mezcla; una animacion inventada se rechaza',
    espera: 'zoom guardado con el color intacto; luego otro color conserva el zoom; "x" da 400',
    ejecutar: async () => {
      const animacion = await ana.as('patch')(`/api/sites/${anaSite}`).send({ theme: { transition: 'zoom' } });
      const color = await ana.as('patch')(`/api/sites/${anaSite}`).send({ theme: { primary: '#aa0000' } });
      const raro = await ana.as('patch')(`/api/sites/${anaSite}`).send({ theme: { transition: 'x' } });
      return { animacion, color, raro: raro.status };
    },
    verificar: ({ animacion, color, raro }) => {
      expect(animacion.body.theme).toMatchObject({ primary: '#112233', transition: 'zoom' });
      expect(color.body.theme).toMatchObject({ primary: '#aa0000', transition: 'zoom' });
      expect(raro).toBe(400);
    },
  });

  describeCase('sitios (e2e)', {
    que: 'el modo de color (claro, oscuro o ambos) se mezcla con el tema y uno inventado se rechaza',
    espera: 'solo claro guardado con el color y la animacion intactos; "gris" da 400',
    ejecutar: async () => {
      const claro = await ana.as('patch')(`/api/sites/${anaSite}`).send({ theme: { mode: 'light' } });
      const raro = await ana.as('patch')(`/api/sites/${anaSite}`).send({ theme: { mode: 'gris' } });
      return { claro, raro: raro.status };
    },
    verificar: ({ claro, raro }) => {
      expect(claro.body.theme).toMatchObject({ primary: '#aa0000', transition: 'zoom', mode: 'light' });
      expect(raro).toBe(400);
    },
  });

  describeCase('sitios (e2e)', {
    que: 'publicar y volver a borrador',
    espera: 'PUBLISHED con fecha; luego DRAFT; mis sitios lista solo el de Ana',
    ejecutar: async () => {
      const publicado = await ana.as('post')(`/api/sites/${anaSite}/publish`);
      const borrador = await ana.as('post')(`/api/sites/${anaSite}/unpublish`);
      const mios = await ana.as('get')('/api/sites/mine');
      return { publicado: publicado.body, borrador: borrador.body.status, mios: mios.body.items.map((s: { slug: string }) => s.slug) };
    },
    verificar: ({ publicado, borrador, mios }) => {
      expect(publicado.status).toBe('PUBLISHED');
      expect(publicado.publishedAt).toBeTruthy();
      expect(borrador).toBe('DRAFT');
      expect(mios).toEqual(['ana-estudio']);
    },
  });

  describeCase('sitios (e2e)', {
    que: 'sin sesion no se puede crear un sitio',
    espera: '401',
    ejecutar: async () => (await t.web('post')('/api/sites').send(siteBody('anonimo'))).status,
    verificar: (status) => expect(status).toBe(401),
  });
});

