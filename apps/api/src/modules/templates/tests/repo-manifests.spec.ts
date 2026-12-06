import { manifestProblems, type TemplateManifest } from '@app/shared';
import { resolve } from 'node:path';
import { describeCase } from '@test/support/describe-case';
import { loadManifests } from '../utils/manifest-loader';

/** Los manifiestos reales de packages/templates se cargan como los carga `pnpm templates:sync` y son validos. */
const ROOT = resolve(__dirname, '../../../../../../packages/templates');

describe('Manifiestos del repositorio', () => {
  describeCase('templates', {
    que: 'cargar los manifiestos de packages/templates (sin _base ni _ui)',
    espera: 'las 4 plantillas de sitio, sin problemas',
    ejecutar: () => {
      const manifests = loadManifests(ROOT) as TemplateManifest[];
      return { ids: manifests.map((m) => m.id).sort(), problemas: manifests.flatMap((m) => manifestProblems(m)) };
    },
    verificar: ({ ids, problemas }) => {
      expect(ids).toEqual(['local-barrio', 'portafolio-galeria', 'productos-vitrina', 'servicios-claro']);
      expect(problemas).toEqual([]);
    },
  });
});
