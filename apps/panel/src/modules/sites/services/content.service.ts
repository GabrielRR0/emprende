import type { FieldSpec, Locale, LocalizedText } from '@app/shared';
import { api } from '@/lib/api';

/** Espejo de SiteContentResource del API (apps/api/src/modules/site-content/contracts/resources). */
export interface ContentSection {
  key: string;
  label: LocalizedText;
  fields: Record<string, FieldSpec>;
  content: Record<string, unknown>;
  updatedAt: string | null;
}
export interface ContentPage {
  key: string;
  required: boolean;
  enabled: boolean;
  sections: ContentSection[];
}
export interface SiteContent {
  siteId: string;
  templateId: string;
  locales: Locale[];
  pages: ContentPage[];
  pageLimit: number | null;
}
export interface SavedSection {
  pageKey: string;
  key: string;
  content: Record<string, unknown>;
  updatedAt: string;
  version: number;
}
/** Espejo de MediaResource del API. */
export interface MediaImage {
  id: string;
  urls: { thumb: string; medium: string; hd: string };
}

const base = (siteId: string) => `/sites/${encodeURIComponent(siteId)}`;

export const contentService = {
  read: (siteId: string) => api<SiteContent>(`${base(siteId)}/content`),
  saveSection: (siteId: string, pageKey: string, sectionKey: string, content: Record<string, unknown>) =>
    api<SavedSection>(`${base(siteId)}/content/pages/${encodeURIComponent(pageKey)}/sections/${encodeURIComponent(sectionKey)}`, { method: 'PUT', json: { content } }),
  setPageEnabled: (siteId: string, pageKey: string, enabled: boolean) =>
    api<SiteContent>(`${base(siteId)}/content/pages/${encodeURIComponent(pageKey)}`, { method: 'PATCH', json: { enabled } }),
  images: (siteId: string) => api<{ items: MediaImage[] }>(`${base(siteId)}/media`).then((r) => r.items),
  upload: (siteId: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api<MediaImage>(`${base(siteId)}/media`, { method: 'POST', form });
  },
};
