import type { Locale, LocalizedText, SiteTheme, TemplateCategory } from '@app/shared';
import { api } from '@/lib/api';

/** Espejo de SiteResource del API (apps/api/src/modules/sites/contracts/resources). */
export interface Site {
  id: string;
  slug: string;
  name: string;
  category: TemplateCategory;
  templateId: string;
  theme: SiteTheme;
  locales: Locale[];
  currency: string;
  storeTemplateId: string | null;
  status: 'DRAFT' | 'PUBLISHED';
  suspended: boolean;
  version: number;
  publishedAt: string | null;
  url: string;
  plan: { code: string; name: LocalizedText };
}

export interface SlugCheck {
  slug: string;
  available: boolean;
  problem: string | null;
}

export interface TemplateSummary {
  id: string;
  category: TemplateCategory;
  kind: 'site' | 'store';
  name: LocalizedText;
  description: LocalizedText;
  minPlan: string | null;
  featured: boolean;
}

export interface CreateSiteInput {
  name: string;
  slug: string;
  category: TemplateCategory;
  templateId: string;
  locales: Locale[];
}

export const sitesService = {
  get: (id: string) => api<Site>(`/sites/${encodeURIComponent(id)}`),
  mine: () => api<{ items: Site[] }>('/sites/mine').then((r) => r.items),
  slugCheck: (slug: string, signal?: AbortSignal) => api<SlugCheck>(`/sites/slug-check?slug=${encodeURIComponent(slug)}`, { signal }),
  templates: (category: TemplateCategory, signal?: AbortSignal) => api<TemplateSummary[]>(`/templates?category=${encodeURIComponent(category)}`, { signal }),
  create: (input: CreateSiteInput) => api<Site>('/sites', { method: 'POST', json: input }),
};
