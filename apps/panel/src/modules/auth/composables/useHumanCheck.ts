import { onMounted, ref } from 'vue';
import type { ComponentPublicInstance } from 'vue';
import { authService } from '../services/auth.service';

/** Estado del "no soy un robot" de un formulario: si esta activo, la clave y el token vigente. */
export function useHumanCheck() {
  const siteKey = ref<string | null>(null);
  const ready = ref(false);
  const token = ref('');
  const widget = ref<(ComponentPublicInstance & { reset: () => void }) | null>(null);
  onMounted(async () => {
    try {
      const check = await authService.humanCheck();
      siteKey.value = check.enabled ? check.siteKey : null;
    } catch {
      siteKey.value = null;
    } finally {
      ready.value = true;
    }
  });
  /** Falta el token y el servidor lo exige (el boton espera hasta tenerlo). */
  const missing = () => siteKey.value !== null && !token.value;
  /** Gasta el token (cada uno sirve una vez) y pide otro. */
  const spend = () => {
    const current = token.value || undefined;
    token.value = '';
    return current;
  };
  const renew = () => widget.value?.reset();
  return { siteKey, ready, token, widget, missing, spend, renew };
}
