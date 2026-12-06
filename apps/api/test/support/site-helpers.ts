import type request from 'supertest';
import type { TemplateManifest } from '@app/shared';
import { TemplatesService } from '../../src/modules/templates';
import { createAdmin, loginAdmin, registerVerified } from './auth-helpers';
import { TEMPLATE_FIXTURES } from './template-fixtures';
import type { TestApp } from './test-app';

type Method = 'get' | 'post' | 'put' | 'delete' | 'patch';

/** Una sesion lista para pedir rutas: `as('get')('/api/sites/mine')`. */
export interface Session {
  userId: string;
  token: string;
  as: (method: Method) => (url: string) => request.Test;
}

const session = (t: TestApp, userId: string, token: string): Session => ({
  userId,
  token,
  as: (method) => (url) => t.web(method)(url).set('Authorization', `Bearer ${token}`),
});

/** Carga el catalogo de plantillas de prueba (lo mismo que hace `pnpm templates:sync`). */
export const syncTemplates = (t: TestApp, manifests: unknown[] = TEMPLATE_FIXTURES) => t.app.get(TemplatesService).sync(manifests);

/** Emprendedor nuevo, registrado y verificado por la API. */
export async function merchant(t: TestApp, email: string): Promise<Session> {
  const { userId, accessToken } = await registerVerified(t, email);
  return session(t, userId, accessToken);
}

/** Admin con 2FA y sesion recien iniciada (sirve para las rutas que piden 2FA reciente). */
export async function adminSession(t: TestApp, email: string): Promise<Session> {
  const { userId, secret } = await createAdmin(t, email, true);
  return session(t, userId, await loginAdmin(t, email, secret));
}

/** Datos validos para crear un sitio; se pisan los que haga falta. */
export const siteBody = (slug: string, extra: Record<string, unknown> = {}) => ({
  name: 'Mi Negocio',
  slug,
  category: 'servicios',
  templateId: 'servicios-a',
  ...extra,
});

/** Crea un sitio y devuelve su id (falla el test si no se pudo). */
export async function createSite(owner: Session, slug: string, extra: Record<string, unknown> = {}): Promise<string> {
  const res = await owner.as('post')('/api/sites').send(siteBody(slug, extra));
  if (res.status !== 201) throw new Error(`No se pudo crear el sitio ${slug}: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.id as string;
}

export type { TemplateManifest };
