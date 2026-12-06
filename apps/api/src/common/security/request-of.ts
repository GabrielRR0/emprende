import { isIP } from 'node:net';
import type { ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import type { AppRequest } from './types';

/**
 * Devuelve la peticion Express tanto en REST como en GraphQL, para que TODOS los guards
 * (origen de la app, bloqueos, JWT, roles) protejan las dos puertas por igual.
 * Si el contexto no es ninguno de los dos (ej. websockets) devuelve undefined y el guard NIEGA el acceso.
 */
export function requestOf(context: ExecutionContext): AppRequest | undefined {
  const type = context.getType<string>();
  if (type === 'http') return context.switchToHttp().getRequest<AppRequest>();
  if (type === 'graphql') return GqlExecutionContext.create(context).getContext<{ req: AppRequest }>().req;
  return undefined;
}

/** Respuesta Express (la necesita el rate limit). */
export function responseOf(context: ExecutionContext) {
  const type = context.getType<string>();
  if (type === 'graphql') return GqlExecutionContext.create(context).getContext<{ res: unknown }>().res;
  return context.switchToHttp().getResponse();
}

/** Cabecera con la IP del visitante que manda el servidor de los sitios (solo cuenta para el cliente `sites`). */
export const VISITOR_IP_HEADER = 'x-visitor-ip';

/** La IP valida de la cabecera, o undefined. */
export function visitorIpFrom(request: AppRequest): string | undefined {
  const header = request.headers[VISITOR_IP_HEADER];
  const value = (Array.isArray(header) ? header[0] : header)?.trim();
  return value && value.length <= 45 && isIP(value) ? value : undefined;
}

/**
 * IP de quien hace la accion: la del visitante cuando llama el servidor de los sitios (asi el rate limit, los bloqueos,
 * Turnstile y la auditoria ven al comprador real y no al servidor), y la de la conexion para todo lo demas.
 */
export const clientIpOf = (request: AppRequest): string => request.visitorIp ?? request.ip ?? 'unknown';
