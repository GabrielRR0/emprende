import { manifestProblems, sectionContentProblems, type TemplateManifest } from '@app/shared';
import { describeCase } from '@test/support/describe-case';
import { SERVICIOS_A, TEMPLATE_FIXTURES } from '@test/support/template-fixtures';
import { manifestHash } from '../utils/template-mapper';

const hero = SERVICIOS_A.pages[0].sections[0].fields;
const conPaginas = (pages: unknown) => ({ ...SERVICIOS_A, pages }) as unknown as TemplateManifest;

describe('Reglas de manifiestos y contenido de secciones', () => {
  describeCase('templates', {
    que: 'los manifiestos de prueba cumplen el contrato de su categoria',
    espera: 'ningun problema',
    ejecutar: () => TEMPLATE_FIXTURES.flatMap((m) => manifestProblems(m)),
    verificar: (problemas) => expect(problemas).toEqual([]),
  });

  describeCase('templates', {
    que: 'rechaza un manifiesto sin una pagina obligatoria, con una pagina ajena a la categoria, una lista dentro de otra y un tipo inventado',
    espera: 'un problema por cada cosa',
    ejecutar: () =>
      manifestProblems(
        conPaginas([
          { key: 'home', sections: [{ key: 'a', label: { es: 'A' }, fields: { x: { type: 'list', max: 2, fields: { y: { type: 'list', max: 1, fields: {} } } } } }] },
          { key: 'about', sections: [{ key: 'b', label: { es: 'B' }, fields: { z: { type: 'script' } } }] },
          { key: 'contacto', sections: [{ key: 'c', label: { es: 'C' }, fields: { t: { type: 'text', max: 10 } } }] },
          { key: 'carrito', sections: [{ key: 'd', label: { es: 'D' }, fields: { t: { type: 'text', max: 10 } } }] },
        ]),
      ).join(' | '),
    verificar: (texto) => {
      expect(texto).toContain('falta la pagina obligatoria "servicios"');
      expect(texto).toContain('no tiene la pagina "carrito"');
      expect(texto).toContain('no se permiten listas dentro de listas');
      expect(texto).toContain('tipo "script" no existe');
    },
  });

  describeCase('templates', {
    que: 'rechaza una seccion con key de mas de 40 caracteres (no cabria en la columna de la base)',
    espera: 'un problema de key invalida',
    ejecutar: () =>
      manifestProblems(
        conPaginas(SERVICIOS_A.pages.map((p, i) => (i === 0 ? { ...p, sections: [{ ...p.sections[0], key: 'a'.repeat(41) }] } : p))),
      ).join(' | '),
    verificar: (texto) => expect(texto).toContain('seccion con key invalida'),
  });

  describeCase('templates', {
    que: 'el hash del manifiesto no depende del orden de las claves',
    espera: 'el mismo hash para el mismo contenido escrito en otro orden',
    ejecutar: () => {
      const { id, category, kind, name, description, minPlan, pages } = SERVICIOS_A;
      const reordenado = { pages, minPlan, description, name, kind, category, id } as TemplateManifest;
      return manifestHash(SERVICIOS_A) === manifestHash(reordenado);
    },
    verificar: (igual) => expect(igual).toBe(true),
  });

  describeCase('templates', {
    que: 'el contenido valido de una seccion pasa',
    espera: 'ningun problema con titulo es/en, un enlace https y una imagen subida',
    ejecutar: () =>
      sectionContentProblems(hero, { title: { es: 'Hola', en: 'Hi' }, cta: 'https://wa.me/584141112233', image: '3f1c2b7a-1d2e-4f5a-9b8c-7d6e5f4a3b2c' }, ['es', 'en']),
    verificar: (problemas) => expect(problemas).toEqual([]),
  });

  describeCase('templates', {
    que: 'rechaza enlaces peligrosos, campos no declarados, ingles en un sitio sin ingles, caracteres invisibles y titulo vacio',
    espera: 'un problema por cada cosa',
    ejecutar: () =>
      sectionContentProblems(
        hero,
        {
          title: { es: ' ', en: 'Hi' },
          subtitle: { es: 'oculto\u202Eotxet' },
          cta: 'javascript:alert(1)',
          image: 'https://otro-sitio.com/foto.png',
          onclick: 'x',
        },
        ['es'],
      ).join(' | '),
    verificar: (texto) => {
      expect(texto).toContain('title.es: es obligatorio');
      expect(texto).toContain('el sitio no tiene activado "en"');
      expect(texto).toContain('subtitle.es: tiene caracteres invisibles');
      expect(texto).toContain('cta: solo enlaces https:, mailto: o tel:');
      expect(texto).toContain('image: debe ser una imagen subida a la plataforma');
      expect(texto).toContain('onclick: campo no declarado');
    },
  });

  describeCase('templates', {
    que: 'otros esquemas de enlace se rechazan: data:, http: y vbscript:',
    espera: 'los tres rechazados; mailto: y tel: aceptados',
    ejecutar: () =>
      ['data:text/html,<script>', 'http://inseguro.com', 'vbscript:msgbox', 'mailto:hola@correo.com', 'tel:+58 414 111 2233'].map(
        (cta) => sectionContentProblems(hero, { title: { es: 'T' }, cta }, ['es']).length === 0,
      ),
    verificar: (aceptados) => expect(aceptados).toEqual([false, false, false, true, true]),
  });
});
