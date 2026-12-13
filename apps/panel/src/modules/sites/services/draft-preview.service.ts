import type { SiteData } from '@app/shared';
import { env } from '@/config/env';

/** Donde se ve el borrador: el servidor de sitios (apps/sites) en modo vista previa. */
export const draftBase = () => env.sitesBaseUrl.replace(/\/$/, '');

/**
 * Manda el sitio que se esta editando a apps/sites y devuelve el id con el que se ve (/preview-draft/<id>). Con un id ya
 * conocido lo reemplaza. Va directo al servidor de sitios, sin sesion ni cookies: el borrador es del propio dueno y solo existe
 * en memoria del servidor en modo vista previa.
 */
export async function publishDraft(site: SiteData, id: string | null, signal?: AbortSignal): Promise<string> {
  const response = await fetch(`${draftBase()}/preview-draft`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id, site }),
    credentials: 'omit',
    ...(signal ? { signal } : {}),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = (await response.json()) as { id?: unknown };
  if (typeof body.id !== 'string') throw new Error('respuesta sin id');
  return body.id;
}
