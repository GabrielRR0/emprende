import { createHash } from 'node:crypto';
import type { LocalizedText, TemplateCategory, TemplateKind, TemplateManifest, TemplatePage } from '@app/shared';
import { DbSupport } from '@/support/db';
import type { AdminTemplateResource, TemplateDetailResource, TemplateResource } from '../contracts/resources';

export const pagesOf = (template: Pick<DbSupport.Template, 'pages'>): TemplatePage[] => template.pages as unknown as TemplatePage[];

export const toTemplateResource = (row: DbSupport.Template): TemplateResource => ({
  id: row.id,
  category: row.category as TemplateCategory,
  kind: row.kind as TemplateKind,
  name: row.name as unknown as LocalizedText,
  description: row.description as unknown as LocalizedText,
  minPlan: row.minPlan,
  featured: row.featured,
});

export const toTemplateDetailResource = (row: DbSupport.Template): TemplateDetailResource => ({ ...toTemplateResource(row), pages: pagesOf(row) });

export const toAdminTemplateResource = (row: DbSupport.Template & { _count: { sites: number } }): AdminTemplateResource => ({
  ...toTemplateResource(row),
  active: row.active,
  available: row.available,
  sites: row._count.sites,
  syncedAt: row.syncedAt,
});

/** JSON con las claves ordenadas: el mismo manifiesto da siempre el mismo hash. */
const canonical = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
};

export const manifestHash = (manifest: TemplateManifest): string => createHash('sha256').update(canonical(manifest)).digest('hex');

/** Lo que el sync escribe de un manifiesto. NUNCA incluye `active` ni `featured` (decisiones del admin). */
export const manifestColumns = (manifest: TemplateManifest) => ({
  category: manifest.category,
  kind: manifest.kind,
  name: { ...manifest.name },
  description: { ...manifest.description },
  minPlan: manifest.minPlan ?? null,
  pages: manifest.pages as unknown as DbSupport.Prisma.InputJsonValue,
  manifestHash: manifestHash(manifest),
});
