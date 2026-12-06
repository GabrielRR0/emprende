import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppConfig } from '@/config';
import { CryptoService } from '../../crypto';
import { SITES_SERVER_KEY, SKIP_APP_CHECK_KEY } from '../decorators';
import { requestOf, visitorIpFrom } from '../request-of';
import type { AppClient } from '../types';

/**
 * Solo nuestras apps pueden llamar al API:
 *  - Si la peticion trae Origin (navegador), debe estar en la lista blanca de CORS.
 *  - Debe traer X-App-Client (web|mobile|sites) y X-App-Key con la clave de esa app.
 *  - El cliente `sites` (servidor de los sitios publicos) solo entra a rutas marcadas con @SitesServer().
 * Es una capa mas, no la unica: ninguna cabecera es infalsificable.
 */
@Injectable()
export class AppOriginGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: AppConfig,
    private readonly crypto: CryptoService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = requestOf(context);
    if (!request) return false; // contexto desconocido: se niega

    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_APP_CHECK_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skip) return true;

    const origin = request.headers.origin;
    if (origin && !this.config.security.corsAllowedOrigins.includes(origin)) {
      throw new ForbiddenException('Origen no permitido');
    }

    const client = String(request.headers['x-app-client'] ?? '') as AppClient;
    const key = String(request.headers['x-app-key'] ?? '');
    const keys = this.config.security.clientKeys;
    // Object.hasOwn: un x-app-client como "toString" no debe leer algo heredado del objeto.
    const expected = Object.hasOwn(keys, client) ? keys[client] : undefined;

    if (!expected || !key || !this.crypto.safeEqual(key, expected)) {
      throw new ForbiddenException('Cliente no autorizado');
    }
    if (client === 'sites' && !this.reflector.getAllAndOverride<boolean>(SITES_SERVER_KEY, [context.getHandler(), context.getClass()])) {
      throw new ForbiddenException('Cliente no autorizado para esta ruta');
    }

    request.appClient = client;
    // Solo el servidor de los sitios puede decir de que visitante viene la peticion; a cualquier otro se le ignora.
    if (client === 'sites') request.visitorIp = visitorIpFrom(request);
    return true;
  }
}
