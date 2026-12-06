import { describeCase } from '@test/support/describe-case';
import { SERVICIOS_A } from '@test/support/template-fixtures';
import { enabledPageCount, pageLayout } from '../utils/page-layout';

describe('Paginas del sitio segun la plantilla', () => {
  describeCase('site-content', {
    que: 'las paginas obligatorias de la categoria siempre estan activas; las opcionales solo si el dueno las encendio',
    espera: 'home, about, servicios y contacto activas; portafolio activa; testimonios apagada',
    ejecutar: () => pageLayout('servicios', SERVICIOS_A.pages, new Set(['portafolio'])).map((p) => `${p.key}:${p.required ? 'R' : 'O'}:${p.enabled ? 'on' : 'off'}`),
    verificar: (paginas) => expect(paginas).toEqual(['home:R:on', 'about:R:on', 'servicios:R:on', 'contacto:R:on', 'portafolio:O:on', 'testimonios:O:off']),
  });

  describeCase('site-content', {
    que: 'una pagina guardada que la plantilla actual no tiene no cuenta para el limite',
    espera: '4 obligatorias + 0 opcionales = 4 (la pagina "galeria" guardada no existe en esta plantilla)',
    ejecutar: () => enabledPageCount(pageLayout('servicios', SERVICIOS_A.pages, new Set(['galeria']))),
    verificar: (total) => expect(total).toBe(4),
  });
});
