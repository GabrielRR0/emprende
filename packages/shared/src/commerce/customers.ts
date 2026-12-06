/**
 * Clave con la que se reconoce a un mismo comprador dentro de un sitio (no hay cuentas de comprador): los digitos del
 * telefono si tiene al menos 7; si no, el correo en minusculas. null = no hay como reconocerlo.
 */
export function contactKey(phone: string | null | undefined, email: string | null | undefined): string | null {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length >= 7) return `tel:${digits.slice(-15)}`;
  const mail = (email ?? '').trim().toLowerCase();
  return mail ? `mail:${mail.slice(0, 154)}` : null;
}

/** Telefono como se guarda: solo +, digitos y espacios. */
export const PHONE = /^\+?[0-9 ()-]{7,20}$/;
