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
  /** La direccion que tendria el sitio (por ruta o por subdominio, segun el ajuste del admin). */
  url?: string;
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
  templates: (category?: TemplateCategory, signal?: AbortSignal) => api<TemplateSummary[]>(category ? `/templates?category=${encodeURIComponent(category)}` : '/templates', { signal }),
  create: (input: CreateSiteInput) => api<Site>('/sites', { method: 'POST', json: input }),
  /** Otra plantilla de la MISMA categoria: el contenido se conserva. */
  changeTemplate: (id: string, templateId: string) => api<Site>(`/sites/${encodeURIComponent(id)}`, { method: 'PATCH', json: { templateId } }),
  /** Tema del sitio: se manda SOLO lo que cambia (color, acento, letra o animacion); el API lo mezcla con lo guardado. */
  changeTheme: (id: string, theme: Partial<SiteTheme>) => api<Site>(`/sites/${encodeURIComponent(id)}`, { method: 'PATCH', json: { theme } }),
  /** Idiomas del sitio: ['es'] (solo espanol) o ['es', 'en'] (el selector de idioma aparece solo con mas de uno). */
  changeLocales: (id: string, locales: Locale[]) => api<Site>(`/sites/${encodeURIComponent(id)}`, { method: 'PATCH', json: { locales } }),
  /** Moneda de los precios (no convierte los precios ya escritos; el API la rechaza con pedidos abiertos). */
  changeCurrency: (id: string, currency: string) => api<Site>(`/sites/${encodeURIComponent(id)}`, { method: 'PATCH', json: { currency } }),
  /** Publica el sitio (lo hace visible para todos). */
  publish: (id: string) => api<Site>(`/sites/${encodeURIComponent(id)}/publish`, { method: 'POST' }),
  /** Plantilla de la tienda (/tienda del sitio); null la apaga. */
  changeStoreTemplate: (id: string, storeTemplateId: string | null) => api<Site>(`/sites/${encodeURIComponent(id)}`, { method: 'PATCH', json: { storeTemplateId } }),
};
