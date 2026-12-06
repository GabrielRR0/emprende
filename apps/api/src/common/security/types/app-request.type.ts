import type { Request } from 'express';
import type { AuthUserContext } from './auth-user-context.type';

/** web y mobile = nuestras apps; sites = el servidor de los sitios publicos (solo rutas @SitesServer()). */
export type AppClient = 'web' | 'mobile' | 'sites';

/** Peticion de Express con lo que le agregan los guards: usuario, pais y app de origen. */
export interface AppRequest extends Request {
  user?: AuthUserContext;
  /** Pais de confianza de la peticion (modules/security/geo); null si no se sabe. */
  country?: string | null;
  appClient?: AppClient;
  /**
   * IP del visitante de un sitio publico, que reenvia el servidor de los sitios (cliente `sites`) en `x-visitor-ip`.
   * Solo se acepta de ese cliente (AppOriginGuard); para los demas no existe y manda `ip`.
   */
  visitorIp?: string;
}
