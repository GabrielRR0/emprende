/**
 * Llaves de acceso (passkeys) en el navegador. Funciones puras: se prueban sin navegador.
 * 'cancelled' = la persona cerro el aviso o se acabo el tiempo; 'duplicate' = este dispositivo ya tiene una de la cuenta;
 * 'unsupported' = el dispositivo o la pagina no puede usarlas; 'failed' = cualquier otro fallo del dispositivo.
 */
export type PasskeyIssue = 'cancelled' | 'duplicate' | 'unsupported' | 'failed';

/** El navegador sabe crear y usar llaves, y leer las opciones en JSON que manda el API (Chrome 129+, Safari 18+, Firefox 119+). */
export function passkeysAvailable(scope: object = globalThis): boolean {
  const target = scope as { PublicKeyCredential?: unknown; navigator?: { credentials?: unknown } };
  const credential = target.PublicKeyCredential;
  if (typeof credential !== 'function' || typeof target.navigator?.credentials !== 'object') return false;
  const statics = credential as unknown as Record<string, unknown>;
  return typeof statics.parseCreationOptionsFromJSON === 'function' && typeof statics.parseRequestOptionsFromJSON === 'function';
}

const BY_NAME: Record<string, PasskeyIssue> = {
  NotAllowedError: 'cancelled',
  AbortError: 'cancelled',
  InvalidStateError: 'duplicate',
  NotSupportedError: 'unsupported',
  SecurityError: 'unsupported',
};

/** Que paso cuando el DISPOSITIVO fallo; null si el error no viene del dispositivo (por ejemplo, una respuesta del API). */
export function passkeyIssue(error: unknown): PasskeyIssue | null {
  const name = (error as { name?: unknown } | null)?.name;
  if (typeof name !== 'string') return null;
  if (name in BY_NAME) return BY_NAME[name]!;
  return name === 'ConstraintError' || name === 'UnknownError' || name === 'DataError' ? 'failed' : null;
}
