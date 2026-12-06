import type { INestApplicationContext } from '@nestjs/common';
import type { TemplateSyncResultResource } from '../contracts/resources';
import { TemplatesService } from '../services/templates.service';
import { loadManifests } from '../utils/manifest-loader';

/** `pnpm templates:sync`: lee los manifiestos del repositorio y llama a UN service. */
export async function templatesSyncCommand(app: INestApplicationContext, templatesRoot: string): Promise<TemplateSyncResultResource> {
  return app.get(TemplatesService).sync(loadManifests(templatesRoot));
}
