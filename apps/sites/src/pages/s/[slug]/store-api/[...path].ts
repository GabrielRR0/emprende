/**
 * /s/<slug>/store-api/*: lo mismo que /store-api pero para un sitio abierto por ruta (modo "path"). Solo en el dominio
 * raiz; el slug sale de la ruta y se valida (ver lib/store-api-handler.ts).
 */
import { storeApiHandler } from '../../../../lib/store-api-handler';

export const prerender = false;

const handler = storeApiHandler((params) => params.slug);
export const GET = handler;
export const POST = handler;
