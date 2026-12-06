/**
 * A donde manda el guardia: sin sesion a /login (recordando a donde iba); con sesion, fuera de las pantallas de ingreso;
 * las pantallas de administracion (`meta.admin`) solo para el rol ADMIN (el API tambien lo exige: esto solo evita mostrar pantallas vacias).
 */
export function guardTarget(to: { meta: Record<string, unknown>; fullPath: string }, authed: boolean, admin = false): string | null {
  if (to.meta.auth && !authed) return `/login?next=${encodeURIComponent(to.fullPath)}`;
  if (to.meta.admin && !admin) return '/';
  if (to.meta.guest && authed) return '/';
  return null;
}
