import { computed, onBeforeUnmount, ref } from 'vue';
import type { Locale, StoreDeliveryQuote } from '@app/shared';
import { createLatest, type StoreApiError } from '../api';
import { errorText } from '../i18n';

type Point = { lat: number; lng: number };

/**
 * Cobertura y costo de envio del punto elegido en el mapa. Reglas que cuida:
 *  - al mover el pin la cotizacion anterior se descarta DE INMEDIATO (no se puede enviar con la cobertura de otro punto);
 *  - solo vale la respuesta de la ULTIMA cotizacion (una tardia de un punto viejo no pisa a la nueva);
 *  - mientras cotiza, `pending` es true y el pedido no se puede enviar.
 * El costo que se cobra lo recalcula el API al crear el pedido: esto es solo lo que se muestra.
 */
export function useDeliveryQuote(quoteFor: (point: Point, signal: AbortSignal) => Promise<StoreDeliveryQuote>, locale: Locale) {
  const latest = createLatest();
  const point = ref<Point | null>(null);
  const quote = ref<StoreDeliveryQuote | null>(null);
  const pending = ref(false);
  const error = ref('');

  async function setPoint(next: Point | null) {
    latest.cancel();
    point.value = next;
    quote.value = null;
    error.value = '';
    pending.value = false;
    if (!next) return;
    pending.value = true;
    try {
      const result = await latest.run((signal) => quoteFor(next, signal));
      if (result.stale) return;
      quote.value = result.value;
    } catch (e) {
      error.value = errorText(locale, e as StoreApiError);
    }
    pending.value = false;
  }

  const covered = computed(() => quote.value?.covered === true);
  onBeforeUnmount(() => latest.cancel());
  return { point, quote, pending, error, covered, setPoint };
}
