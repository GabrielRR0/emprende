import { defineMiddleware } from 'astro:middleware';
import { sitesEnv } from './config/env';
import { CACHE, frameOriginFor, HSTS, originOf, SECURITY_HEADERS, withCspExtra } from './lib/http';

/** Cabeceras de seguridad en toda respuesta, sin cookies, y no-store para lo que no declaro su cache. */
export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  const frameOrigin = frameOriginFor(context.url.pathname, sitesEnv().preview, sitesEnv().panelUrl);
  // La pagina de la tienda declara su propio Permissions-Policy (ubicacion para la entrega): no se pisa.
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) if (name !== 'Permissions-Policy' || !response.headers.has(name)) response.headers.set(name, value);
  response.headers.set('Content-Security-Policy', withCspExtra(response.headers.get('Content-Security-Policy'), originOf(sitesEnv().mediaBaseUrl), frameOrigin));
  // X-Frame-Options no admite "solo este origen": en la vista previa para el panel se quita y manda frame-ancestors.
  if (frameOrigin) response.headers.delete('X-Frame-Options');
  if (sitesEnv().sitesBaseUrl.startsWith('https://')) response.headers.set('Strict-Transport-Security', HSTS);
  if (!response.headers.has('Cache-Control')) response.headers.set('Cache-Control', CACHE.NO_STORE);
  // Los sitios publicos no usan cookies: una respuesta guardada en el CDN nunca debe llevar una.
  response.headers.delete('Set-Cookie');
  return response;
});
