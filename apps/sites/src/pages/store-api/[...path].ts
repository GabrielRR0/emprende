/**
 * /store-api/*: el unico camino de las islas de la tienda hacia el API (ver lib/store-proxy.ts). Solo en hosts de sitio
 * (por subdominio); los sitios por ruta usan /s/<slug>/store-api (ver ../s/[slug]/store-api).
 */
import { storeApiHandler } from '../../lib/store-api-handler';

export const prerender = false;

const handler = storeApiHandler(() => undefined);
export const GET = handler;
export const POST = handler;
