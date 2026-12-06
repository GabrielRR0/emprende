/** A donde manda el guardia: sin sesion a /login (recordando a donde iba); con sesion, fuera de las pantallas de ingreso. */
export function guardTarget(to: { meta: Record<string, unknown>; fullPath: string }, authed: boolean): string | null {
  if (to.meta.auth && !authed) return `/login?next=${encodeURIComponent(to.fullPath)}`;
  if (to.meta.guest && authed) return '/';
  return null;
}
