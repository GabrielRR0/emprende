/**
 * ÚNICO archivo del kit que conoce `maplibre-gl`. Para cambiar de librería de mapas
 * se reescribe este archivo (y `createMap.ts` si cambia la API de marcadores); nada más.
 *
 * La librería y su CSS se piden con `import()` dinámico: las páginas sin mapa no pagan nada.
 */
export type { Map as GlMap, Marker as GlMarker, StyleSpecification } from 'maplibre-gl';

export type Library = typeof import('maplibre-gl');

let pending: Promise<Library> | null = null;

export function loadEngine(workerUrl?: string): Promise<Library> {
  if (!pending) {
    pending = Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')])
      .then(([mod]) => {
        const lib = ((mod as unknown as { default?: Library }).default ?? mod) as Library;
        if (workerUrl) lib.setWorkerUrl(workerUrl);
        return lib;
      })
      .catch((err) => {
        pending = null; // que el siguiente intento vuelva a probar
        throw err;
      });
  }
  return pending;
}

/** ¿El navegador puede abrir WebGL? Evita crear un mapa que va a fallar. */
export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}
