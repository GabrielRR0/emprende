import { getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { errorMessage } from '@/support/i18n';
import { ordersService, type Order, type OrderAction } from '../services/orders.service';

/**
 * Un pedido y lo que el emprendedor puede hacerle. Reglas que cuida:
 *  - toda accion (aceptar, rechazar, cancelar, enviar, entregar, confirmar o rechazar un pago) toma el candado ANTES de
 *    esperar al API: un doble clic manda una sola;
 *  - el pedido que se muestra es el que devuelve el API (no una suposicion); si la accion falla queda como estaba y se
 *    recarga, por si cambio mientras tanto (p. ej. el comprador lo cancelo);
 *  - solo vale la ultima carga.
 */
export function useOrder(siteId: string, orderId: string) {
  const order = ref<Order | null>(null);
  const loading = ref(true);
  const busy = ref(false);
  const error = ref('');
  let sequence = 0;
  let alive = true;

  /** `quiet`: recarga sin ocultar el pedido (despues de una accion). */
  async function load(quiet = false) {
    const mine = ++sequence;
    if (!quiet) {
      loading.value = true;
      error.value = '';
    }
    try {
      const found = await ordersService.one(siteId, orderId);
      if (alive && mine === sequence) order.value = found;
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  /** Corre una escritura con el candado y despues vuelve a leer el pedido; devuelve true si salio bien. */
  async function write(action: () => Promise<Order | unknown>): Promise<boolean> {
    if (busy.value || loading.value) return false;
    busy.value = true;
    error.value = '';
    let ok = true;
    try {
      const result = await action();
      if (alive && result && typeof result === 'object' && 'lines' in result) order.value = result as Order;
    } catch (e) {
      ok = false;
      if (alive) error.value = errorMessage(e);
    } finally {
      busy.value = false;
    }
    // Despues de un pago o de un error el estado pudo cambiar: se lee de nuevo.
    if (alive && (!ok || !order.value)) await load(true);
    return ok;
  }

  const act = (action: OrderAction, body: { deliveryFee?: number; merchantNote?: string } = {}) => write(() => ordersService.act(siteId, orderId, action, body));
  const confirmPayment = (reportId: string) => write(async () => { await ordersService.confirmPayment(siteId, reportId); await load(true); });
  const rejectPayment = (reportId: string, reason: string) => write(async () => { await ordersService.rejectPayment(siteId, reportId, reason); await load(true); });

  if (getCurrentInstance()) {
    onMounted(load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { order, loading, busy, error, load: () => load(), act, confirmPayment, rejectPayment };
}
