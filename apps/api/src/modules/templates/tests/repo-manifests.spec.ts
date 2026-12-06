import { manifestProblems, type TemplateManifest } from '@app/shared';
import { resolve } from 'node:path';
import { describeCase } from '@test/support/describe-case';
import { loadManifests } from '../utils/manifest-loader';

/** Los manifiestos reales de templates se cargan como los carga `pnpm templates:sync` y son validos. */
const ROOT = resolve(__dirname, '../../../../../../templates');

describe('Manifiestos del repositorio', () => {
  describeCase('templates', {
    que: 'cargar los manifiestos de templates (sin _compartido/base ni _compartido/ui)',
    espera: 'las plantillas de siempre, sin ids repetidos y todas validas',
    ejecutar: () => {
      const manifests = loadManifests(ROOT) as TemplateManifest[];
      return { ids: manifests.map((m) => m.id).sort(), problemas: manifests.flatMap((m) => manifestProblems(m)) };
    },
    verificar: ({ ids, problemas }) => {
      expect(ids).toEqual(expect.arrayContaining(['local-barrio', 'portafolio-galeria', 'productos-vitrina', 'servicios-claro']));
      expect(new Set(ids).size).toBe(ids.length);
      expect(problemas).toEqual([]);
    },
  });
});
