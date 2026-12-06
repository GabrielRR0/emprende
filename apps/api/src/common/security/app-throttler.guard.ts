import { Injectable, type ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { AppRequest } from './types';
import { requestOf, responseOf } from './request-of';

const READS = new Set(['GET', 'HEAD']);

/**
 * ThrottlerGuard que tambien entiende GraphQL (donde la peticion vive dentro del contexto de Apollo).
 * Servidor de los sitios (cliente `sites`, ya validado por AppOriginGuard y limitado a rutas @SitesServer()):
 *   - lecturas: no se limitan (todas las visitas de todos los sitios llegan desde sus pocas IPs y el CDN las absorbe);
 *   - escrituras (pedidos, mensajes, reportes de pago): se limitan por la IP del VISITANTE (x-visitor-ip). Sin esa
 *     cabecera todas caen en un solo contador compartido, que se agota rapido: nunca quedan sin limite.
 */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    const request = requestOf(context);
    return request?.appClient === 'sites' && READS.has(request.method);
  }

  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    const request = req as unknown as AppRequest;
    if (request.appClient === 'sites') return `visitor:${request.visitorIp ?? 'sin-ip'}`;
    return request.ip ?? 'unknown';
  }

  protected getRequestResponse(context: ExecutionContext) {
    return {
      req: requestOf(context) as unknown as Record<string, unknown>,
      res: responseOf(context) as Record<string, unknown>,
    };
  }
}
