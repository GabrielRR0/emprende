import { randomBytes } from 'node:crypto';
import type { SiteData } from '@app/shared';
import { isSiteData } from './site-api';

/**
 * Borradores para la vista previa del editor (/preview-draft/<id>): el panel manda el sitio tal como lo esta escribiendo y
 * la plantilla REAL lo pinta, igual que a un sitio publicado. Viven solo en memoria de este proceso (30 minutos, tope de 40):
 * es una ayuda de edicion, no un dato. Solo existe con SITES_PREVIEW=1, que nunca se permite en produccion.
 */
export const DRAFT_TTL_MS = 30 * 60 * 1000;
export const DRAFT_MAX = 40;
/** Tamano maximo del borrador (el sitio mas grande permitido por los topes del plan cabe de sobra). */
export const DRAFT_MAX_BYTES = 600 * 1024;
export const DRAFT_ID = /^[a-f0-9]{24}$/;

const drafts = new Map<string, { site: SiteData; expires: number }>();

function purge(now: number) {
  for (const [id, draft] of drafts) if (draft.expires <= now) drafts.delete(id);
  // Con el tope lleno se descarta el mas viejo (un Map conserva el orden de insercion).
  while (drafts.size > DRAFT_MAX) drafts.delete(drafts.keys().next().value as string);
}

/** Guarda el borrador: con un id existente lo reemplaza (y renueva el plazo); si no, crea uno nuevo. Devuelve el id. */
export function putDraft(site: SiteData, id?: string | null, now: number = Date.now()): string {
  purge(now);
  const key = id && DRAFT_ID.test(id) && drafts.has(id) ? id : randomBytes(12).toString('hex');
  drafts.delete(key); // se reinserta al final: el recien tocado es el ultimo en descartarse
  drafts.set(key, { site, expires: now + DRAFT_TTL_MS });
  purge(now);
  return key;
}

export function getDraft(id: string, now: number = Date.now()): SiteData | null {
  purge(now);
  return DRAFT_ID.test(id) ? (drafts.get(id)?.site ?? null) : null;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const HEX = /^#[0-9a-f]{6}$/i;
const FONTS = ['system', 'serif', 'rounded', 'mono'];

/**
 * Valida lo que manda el panel y deja SOLO los campos conocidos (nada de campos de mas que lleguen a una plantilla).
 * La tienda se descarta: la vista previa del editor no lleva carrito. null = forma invalida.
 */
export function parseDraft(value: unknown): SiteData | null {
  if (!isSiteData(value)) return null;
  const v = value as unknown as Record<string, unknown>;
  const theme = v.theme;
  if (!isRecord(theme) || typeof theme.primary !== 'string' || !HEX.test(theme.primary) || typeof theme.accent !== 'string' || !HEX.test(theme.accent) || !FONTS.includes(String(theme.font))) return null;
  const pages = v.pages as unknown[];
  if (pages.length > 20) return null;
  const cleanPages: SiteData['pages'] = [];
  for (const page of pages) {
    if (!isRecord(page) || typeof page.key !== 'string' || !Array.isArray(page.sections) || page.sections.length > 40) return null;
    const sections: SiteData['pages'][number]['sections'] = [];
    for (const section of page.sections) {
      if (!isRecord(section) || typeof section.key !== 'string' || !isRecord(section.content)) return null;
      sections.push({ key: section.key, content: section.content });
    }
    cleanPages.push({ key: page.key, sections });
  }
  const locales = (v.locales as unknown[]).filter((l): l is 'es' | 'en' => l === 'es' || l === 'en');
  return {
    slug: String(v.slug),
    origin: String(v.origin),
    name: String(v.name),
    category: v.category as SiteData['category'],
    templateId: String(v.templateId),
    theme: { ...(theme as unknown as SiteData['theme']) },
    locales,
    pages: cleanPages,
    currency: v.currency as SiteData['currency'],
    store: null,
    badge: v.badge === true,
    version: typeof v.version === 'number' ? v.version : 0,
    publishedAt: typeof v.publishedAt === 'string' ? v.publishedAt : new Date().toISOString(),
  };
}
