/**
 * Para pantallas que piden datos varias veces mientras el usuario escribe (disponibilidad de un slug, busquedas): cada
 * `run` cancela la peticion anterior y descarta su resultado si llega tarde. Solo se usa la respuesta de la ULTIMA.
 */
export function createLatest() {
  let controller: AbortController | null = null;
  let sequence = 0;
  return {
    async run<T>(task: (signal: AbortSignal) => Promise<T>): Promise<{ stale: false; value: T } | { stale: true }> {
      controller?.abort();
      const mine = new AbortController();
      controller = mine;
      const id = ++sequence;
      try {
        const value = await task(mine.signal);
        return id === sequence ? { stale: false, value } : { stale: true };
      } catch (error) {
        if (id !== sequence || (error as Error).name === 'AbortError') return { stale: true };
        throw error;
      }
    },
    cancel() {
      sequence += 1;
      controller?.abort();
    },
  };
}
