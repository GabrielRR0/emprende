import { ref } from 'vue';
import { setAccessToken } from '@/lib/api';
import { authService, session, type TwoFactorSetup } from '@/modules/auth';
import { errorMessage } from '@/support/i18n';

/**
 * Verificacion en dos pasos de la cuenta. Reglas que cuida:
 *  - cada accion (empezar, confirmar, desactivar, regenerar codigos) toma el candado ANTES de esperar al API: un doble
 *    clic manda una sola (si no, "confirmar" dos veces gasta el codigo y falla la segunda);
 *  - al activar, el token nuevo del API (ya con el segundo factor comprobado) reemplaza al anterior y la sesion pasa a
 *    "2FA activo": asi la administracion funciona sin volver a iniciar sesion;
 *  - los codigos de respaldo solo se ven una vez: quedan en `backupCodes` hasta que la persona los cierre.
 */
export function useTwoFactor() {
  const setup = ref<TwoFactorSetup | null>(null);
  const backupCodes = ref<string[]>([]);
  const busy = ref(false);
  const error = ref('');

  async function run(action: () => Promise<void>): Promise<boolean> {
    if (busy.value) return false;
    busy.value = true;
    error.value = '';
    try {
      await action();
      return true;
    } catch (e) {
      error.value = errorMessage(e);
      return false;
    } finally {
      busy.value = false;
    }
  }

  const start = () => run(async () => void (setup.value = await authService.twoFactorSetup()));
  const confirm = (code: string) =>
    run(async () => {
      const result = await authService.twoFactorConfirm(code.trim());
      setAccessToken(result.accessToken);
      if (session.user) session.user.twoFactorEnabled = true;
      backupCodes.value = result.backupCodes;
      setup.value = null;
    });
  const disable = (input: { password?: string; code: string }) =>
    run(async () => {
      await authService.twoFactorDisable({ ...input, code: input.code.trim() });
      if (session.user) session.user.twoFactorEnabled = false;
      backupCodes.value = [];
    });
  const regenerate = (input: { password?: string; code: string }) =>
    run(async () => void (backupCodes.value = (await authService.backupCodes({ ...input, code: input.code.trim() })).backupCodes));
  const cancel = () => {
    setup.value = null;
    error.value = '';
  };
  const dismissCodes = () => {
    backupCodes.value = [];
  };
  return { setup, backupCodes, busy, error, start, confirm, disable, regenerate, cancel, dismissCodes };
}
