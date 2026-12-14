/**
 * Informe de un fallo al arrancar (o de un error que escapo de toda peticion). SOLO usa modulos de Node: tiene que poder
 * ejecutarse aunque falte un paquete. Nunca incluye valores de variables de entorno: el texto del error se limpia de claves en
 * direcciones (postgresql://usuario:clave@...) y, de las variables, solo se mencionan sus nombres.
 */

const CREDENTIALS_IN_URL = /([a-z][a-z0-9+.-]*:\/\/)[^\s@/]+@/gi;

/** Quita usuario y clave de cualquier direccion que aparezca en el texto. */
export const redact = (text: string): string => text.replace(CREDENTIALS_IN_URL, '$1***@');

/** Pista de que hacer, segun el texto del error. La primera que coincide gana. */
const HINTS: ReadonlyArray<readonly [RegExp, string]> = [
  [
    /Cannot find module|MODULE_NOT_FOUND|ERR_MODULE_NOT_FOUND/i,
    'Falta un paquete en el empaquetado de la funcion; NO es un problema de tus variables. Revisa que el paquete este en "dependencies" de apps/api/package.json y que el despliegue incluya los node_modules.',
  ],
  [
    /Variables de entorno invalidas o faltantes/i,
    'Falta una variable o tiene un valor invalido (las de arriba). Vercel > Settings > Environment Variables: corrigelas y vuelve a desplegar.',
  ],
  [
    /Configuracion insegura para produccion/i,
    'En produccion no se permiten valores de desarrollo ni direcciones localhost (las de arriba). Vercel > Settings > Environment Variables: cambialas y vuelve a desplegar.',
  ],
  [
    /Query engine|rhel-openssl|libquery_engine|Prisma Client could not locate/i,
    'Prisma no encontro su motor para Linux: revisa binaryTargets ["native", "rhel-openssl-3.0.x"] en prisma/schema/base.prisma y que "prisma generate" corra en el build.',
  ],
  [
    /P100[0-2]|P1017|Can't reach database|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|Tenant or user not found|password authentication failed/i,
    'No se pudo usar la base de datos. Revisa DATABASE_URL: servidor y puerto 6543 del pooler, usuario postgres.<proyecto>, contrasena (con simbolos codificados) y ?pgbouncer=true&connection_limit=1.',
  ],
  [/STORAGE_PROVIDER|SUPABASE_/i, 'Revisa SUPABASE_URL y SUPABASE_SERVICE_KEY (la clave service_role).'],
];

export const hintFor = (message: string): string => HINTS.find(([pattern]) => pattern.test(message))?.[1] ?? 'Mira la causa de arriba; si no basta, busca su codigo en los registros de la funcion.';

/** Texto listo para console.error: causa, pista y contexto (nombres, nunca valores). */
// eslint-disable-next-line no-restricted-properties -- a proposito: este informe no puede depender de config/, que es justo lo que puede haber fallado
export function startupReport(kind: string, error: unknown, env: NodeJS.ProcessEnv = process.env): string {
  const failure = error instanceof Error ? error : new Error(String(error));
  const message = redact(failure.message);
  const stack = redact(failure.stack ?? '')
    .split('\n')
    .slice(1, 9)
    .join('\n');
  return [
    '',
    `========== ERROR DE LA API (${kind}) ==========`,
    `Causa: ${message}`,
    `Que hacer: ${hintFor(failure.message)}`,
    `Contexto: NODE_ENV=${env.NODE_ENV ?? '(sin definir)'} | VERCEL=${env.VERCEL ?? 'no'} | region=${env.VERCEL_REGION ?? '-'} | node=${process.version}`,
    ...(stack ? ['Traza:', stack] : []),
    '==================================================',
  ].join('\n');
}
