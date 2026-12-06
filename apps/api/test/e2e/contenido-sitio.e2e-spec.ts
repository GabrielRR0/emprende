import { describeCase } from '../support/describe-case';
import { adminSession, createSite, merchant, syncTemplates, type Session } from '../support/site-helpers';
import { createTestApp, type TestApp } from '../support/test-app';

/** Contenido del sitio: secciones validadas contra la plantilla y paginas opcionales con el limite del plan. */
let t: TestApp;
let ana: Session;
let siteId: string;
const base = () => `/api/sites/${siteId}/content`;

beforeAll(async () => {
  t = await createTestApp();
  await syncTemplates(t);
  ana = await merchant(t, 'ana-contenido@correo.com');
  siteId = await createSite(ana, 'ana-contenido', { locales: ['es', 'en'] });
});
afterAll(() => t.close());

describe('Contenido del sitio (e2e)', () => {
  describeCase('contenido (e2e)', {
    que: 'leer el contenido: paginas de la plantilla con sus campos, obligatorias activas y opcionales apagadas',
    espera: '6 paginas; 4 obligatorias activas; portafolio y testimonios apagadas; limite 5',
    ejecutar: async () => (await ana.as('get')(base())).body,
    verificar: (body) => {
      expect(body.pageLimit).toBe(5);
      expect(body.pages.map((p: { key: string; enabled: boolean }) => `${p.key}:${p.enabled}`)).toEqual([
        'home:true',
        'about:true',
        'servicios:true',
        'contacto:true',
        'portafolio:false',
        'testimonios:false',
      ]);
      expect(body.pages[0].sections[0]).toMatchObject({ key: 'hero', content: {}, updatedAt: null });
    },
  });

  describeCase('contenido (e2e)', {
    que: 'guardar la portada con textos es/en y un enlace de WhatsApp',
    espera: '200 con el contenido y la version del sitio subida',
    ejecutar: async () => ana.as('put')(`${base()}/pages/home/sections/hero`).send({ content: { title: { es: 'Hola', en: 'Hi' }, cta: 'https://wa.me/584141112233' } }),
    verificar: (res) => {
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ pageKey: 'home', key: 'hero', content: { title: { es: 'Hola', en: 'Hi' } }, version: 2 });
    },
  });

  describeCase('contenido (e2e)', {
    que: 'contenido malicioso o fuera de la plantilla se rechaza y no se guarda',
    espera: 'javascript: 400 con el motivo; campo no declarado 400; lista con mas de 3 elementos 400; seccion inexistente 404',
    ejecutar: async () => {
      const guardar = (path: string, content: object) => ana.as('put')(`${base()}/pages/${path}`).send({ content });
      const xss = await guardar('home/sections/hero', { title: { es: 'x' }, cta: 'javascript:alert(document.cookie)' });
      const extra = await guardar('home/sections/hero', { title: { es: 'x' }, script: '<script>alert(1)</script>' });
      const lista = await guardar('servicios/sections/lista', { items: [1, 2, 3, 4].map((n) => ({ name: { es: `S${n}` } })) });
      const inexistente = await guardar('home/sections/no-existe', { title: { es: 'x' } });
      const guardado = await t.prisma.siteSection.findUniqueOrThrow({ where: { siteId_pageKey_key: { siteId, pageKey: 'home', key: 'hero' } } });
      return { xss: [xss.status, xss.body.problems], extra: extra.status, lista: lista.status, inexistente: inexistente.status, guardado: guardado.content };
    },
    verificar: ({ xss, extra, lista, inexistente, guardado }) => {
      expect(xss[0]).toBe(400);
      expect(xss[1]).toEqual(['cta: solo enlaces https:, mailto: o tel:']);
      expect([extra, lista, inexistente]).toEqual([400, 400, 404]);
      expect(guardado).toMatchObject({ cta: 'https://wa.me/584141112233' });
    },
  });

  describeCase('contenido (e2e)', {
    que: 'paginas opcionales: el plan gratis permite 5 activas (4 obligatorias + 1)',
    espera: 'portafolio se activa (200); testimonios 403 PLAN_LIMIT_REACHED; una obligatoria no se apaga (400)',
    ejecutar: async () => {
      const activar = (key: string, enabled = true) => ana.as('patch')(`${base()}/pages/${key}`).send({ enabled });
      const portafolio = await activar('portafolio');
      const testimonios = await activar('testimonios');
      const obligatoria = await activar('home', false);
      return { portafolio: portafolio.status, testimonios: [testimonios.status, testimonios.body.code, testimonios.body.limit], obligatoria: obligatoria.status };
    },
    verificar: (r) => expect(r).toEqual({ portafolio: 200, testimonios: [403, 'PLAN_LIMIT_REACHED', 'pages'], obligatoria: 400 }),
  });

  describeCase('contenido (e2e)', {
    que: 'dos activaciones a la vez no pasan el limite',
    espera: 'con ambas apagadas, activar las dos a la vez da una 200 y una 403; queda 1 opcional activa',
    ejecutar: async () => {
      await ana.as('patch')(`${base()}/pages/portafolio`).send({ enabled: false });
      const [a, b] = await Promise.all(['portafolio', 'testimonios'].map((key) => ana.as('patch')(`${base()}/pages/${key}`).send({ enabled: true })));
      const activas = await t.prisma.sitePage.count({ where: { siteId, enabled: true } });
      return { estados: [a.status, b.status].sort(), activas };
    },
    verificar: ({ estados, activas }) => {
      expect(estados).toEqual([200, 403]);
      expect(activas).toBe(1);
    },
  });

  describeCase('contenido (e2e)', {
    que: 'el admin sube el limite de paginas del plan gratis a 6: rige al instante, sin deploy',
    espera: 'la segunda pagina opcional que antes daba 403 ahora se activa (200)',
    ejecutar: async () => {
      const admin = await adminSession(t, 'admin-contenido@correo.com');
      const plan = await t.prisma.plan.findUniqueOrThrow({ where: { code: 'free' } });
      await admin.as('patch')('/api/admin/plans/free').send({ limits: { ...(plan.limits as object), pages: 6 } });
      const apagadas = (await ana.as('get')(base())).body.pages.filter((p: { enabled: boolean }) => !p.enabled).map((p: { key: string }) => p.key);
      return (await ana.as('patch')(`${base()}/pages/${apagadas[0]}`).send({ enabled: true })).status;
    },
    verificar: (status) => expect(status).toBe(200),
  });

  describeCase('contenido (e2e)', {
    que: 'cambiar a otra plantilla de la misma categoria conserva lo escrito',
    espera: 'con servicios-b la portada sigue con "Hola"',
    ejecutar: async () => {
      await ana.as('patch')(`/api/sites/${siteId}`).send({ templateId: 'servicios-b' });
      return (await ana.as('get')(base())).body.pages[0].sections[0].content;
    },
    verificar: (content) => expect(content.title).toEqual({ es: 'Hola', en: 'Hi' }),
  });

  describeCase('contenido (e2e)', {
    que: 'otro emprendedor no puede leer ni escribir el contenido',
    espera: '404 en ambas',
    ejecutar: async () => {
      const otro = await merchant(t, 'otro-contenido@correo.com');
      return [
        (await otro.as('get')(base())).status,
        (await otro.as('put')(`${base()}/pages/home/sections/hero`).send({ content: { title: { es: 'Hackeado' } } })).status,
      ];
    },
    verificar: (estados) => expect(estados).toEqual([404, 404]),
  });
});
