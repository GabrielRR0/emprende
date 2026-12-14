import { describe, expect, it } from 'vitest';
import { passkeyIssue, passkeysAvailable } from '../utils/passkey';

const browser = (extra: Record<string, unknown> = {}) => {
  const PublicKeyCredential = Object.assign(function PublicKeyCredential() {}, { parseCreationOptionsFromJSON() {}, parseRequestOptionsFromJSON() {}, ...extra });
  return { PublicKeyCredential, navigator: { credentials: {} } };
};

describe('passkeysAvailable', () => {
  it('es cierto solo si el navegador sabe crear, usar y leer las opciones en JSON', () => {
    expect(passkeysAvailable(browser())).toBe(true);
  });
  it('es falso sin soporte (sin WebAuthn, navegador viejo sin parse...FromJSON, o sin credenciales)', () => {
    expect(passkeysAvailable({})).toBe(false);
    expect(passkeysAvailable(browser({ parseCreationOptionsFromJSON: undefined }))).toBe(false);
    expect(passkeysAvailable(browser({ parseRequestOptionsFromJSON: undefined }))).toBe(false);
    expect(passkeysAvailable({ PublicKeyCredential: browser().PublicKeyCredential })).toBe(false);
  });
});

describe('passkeyIssue', () => {
  const named = (name: string) => new DOMException('x', name);
  it('explica los fallos del dispositivo', () => {
    expect(passkeyIssue(named('NotAllowedError'))).toBe('cancelled');
    expect(passkeyIssue(named('AbortError'))).toBe('cancelled');
    expect(passkeyIssue(named('InvalidStateError'))).toBe('duplicate');
    expect(passkeyIssue(named('NotSupportedError'))).toBe('unsupported');
    expect(passkeyIssue(named('SecurityError'))).toBe('unsupported');
    expect(passkeyIssue(named('ConstraintError'))).toBe('failed');
  });
  it('deja pasar lo que no viene del dispositivo (errores del API, nulos, textos)', () => {
    expect(passkeyIssue(new Error('boom'))).toBeNull();
    expect(passkeyIssue({ status: 401, code: 'X' })).toBeNull();
    expect(passkeyIssue(null)).toBeNull();
    expect(passkeyIssue('NotAllowedError')).toBeNull();
  });
});
