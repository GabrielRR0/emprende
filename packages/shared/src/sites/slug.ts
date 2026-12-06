/**
 * El slug es el subdominio del sitio (`<slug>.mitienda.com`). Reglas: 3 a 40 caracteres, minusculas, numeros y guiones,
 * sin guion al inicio, al final ni doble (los dobles guiones se reservan para punycode "xn--").
 */
export const SLUG_MIN = 3;
export const SLUG_MAX = 40;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Nombres que nunca puede tomar un cliente: subdominios de la plataforma, rutas tecnicas y palabras que se prestan a
 * suplantacion. Se comparan despues de normalizar.
 */
export const RESERVED_SLUGS: readonly string[] = [
  'admin', 'administrador', 'api', 'app', 'apps', 'assets', 'auth', 'billing', 'blog', 'cdn', 'checkout', 'cuenta',
  'dashboard', 'dev', 'docs', 'email', 'ayuda', 'help', 'img', 'images', 'login', 'mail', 'media', 'mitienda',
  'ns1', 'ns2', 'pago', 'pagos', 'panel', 'payments', 'pedido', 'pedidos', 'preview', 'registro', 'root', 'seguridad',
  'security', 'smtp', 'soporte', 'staging', 'static', 'status', 'store', 'support', 'test', 'tienda', 'uploads',
  'www', 'webmail',
];

/** Minusculas y sin espacios alrededor. No inventa guiones: lo que no cumple se rechaza para que el usuario lo vea. */
export const normalizeSlug = (value: string): string => value.trim().toLowerCase();

/** El motivo por el que un slug no sirve, o null si sirve (sin mirar si ya esta tomado). */
export function slugProblem(raw: string): string | null {
  const slug = normalizeSlug(raw);
  if (slug.length < SLUG_MIN || slug.length > SLUG_MAX) return `Debe tener entre ${SLUG_MIN} y ${SLUG_MAX} caracteres`;
  if (!SLUG_PATTERN.test(slug)) return 'Solo letras minusculas, numeros y guiones (sin guion al inicio, al final ni doble)';
  if (RESERVED_SLUGS.includes(slug)) return 'Ese nombre esta reservado';
  return null;
}
