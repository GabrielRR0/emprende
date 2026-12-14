import { errorMessage, i18n } from '@/support/i18n';
import { passkeyIssue } from '../utils/passkey';

/** Opciones tal como las manda el API (JSON); el navegador las convierte con parse...FromJSON. */
export type PasskeyOptions = Record<string, unknown>;

/** Crea una llave en este dispositivo (pide huella, rostro o PIN). Devuelve lo que el API espera en `credential`. */
export async function createPasskey(options: PasskeyOptions): Promise<unknown> {
  const publicKey = PublicKeyCredential.parseCreationOptionsFromJSON(options as unknown as PublicKeyCredentialCreationOptionsJSON);
  const credential = (await navigator.credentials.create({ publicKey })) as PublicKeyCredential | null;
  if (!credential) throw new DOMException('Sin respuesta del dispositivo', 'NotAllowedError');
  return credential.toJSON();
}

/** Usa una llave existente para entrar o dar el segundo paso. */
export async function getPasskey(options: PasskeyOptions): Promise<unknown> {
  const publicKey = PublicKeyCredential.parseRequestOptionsFromJSON(options as unknown as PublicKeyCredentialRequestOptionsJSON);
  const credential = (await navigator.credentials.get({ publicKey })) as PublicKeyCredential | null;
  if (!credential) throw new DOMException('Sin respuesta del dispositivo', 'NotAllowedError');
  return credential.toJSON();
}

/** Texto para la persona: fallos del dispositivo con su explicacion; lo demas (respuestas del API) por su codigo. */
export function passkeyMessage(error: unknown): string {
  const issue = passkeyIssue(error);
  return issue ? i18n.global.t(`passkey.issue.${issue}`) : errorMessage(error);
}
