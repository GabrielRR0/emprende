# @app/map-kit

Mapa modular sobre MapLibre, sin framework. Viene de creati_hogar_best (`lib/map-kit`) y aquí es un paquete
del monorepo. Lo usan el panel (elegir sedes y zonas de entrega) y los sitios (mostrar sedes y zonas, elegir el
punto de entrega en el checkout).

## Regla de oro
El anfitrión importa **solo** de `@app/map-kit` (API pública) o `@app/map-kit/vue`. Nunca de `core/*`.
Cambiar algo dentro del kit no debe obligar a tocar páginas.

## Qué hay
- `core/` TypeScript puro: `createMap`, `createPicker`, clusters, viewport/URL, geocoder, estilo.
  - `core/engine/maplibre.ts` es el **único** archivo que conoce `maplibre-gl` (se carga con `import()` dinámico).
- `vue/` adaptador: `MapKitView` (mapa, carga diferida al hacerse visible) y `MapKitPicker` (registrar una dirección).
- `styles/map-kit.css` estilos neutros con variables `--mk-*` y `--map-*`.

## Qué pone el anfitrión
Todo lo que es del dominio entra por configuración, no por el kit:
`MapKitConfig` (estilos, vista inicial, límites, geocoder), `labels` ya traducidos, y los
`renderPin(item)` / `renderPopup(item)` si quiere pines propios. Los datos son `MapItem<T>` (`{ id, lat, lng, data }`).
Cada app lo hace en un solo wrapper y `tests/boundaries.test.mjs` lo exige: en el panel `src/support/map-kit` (como
`useMapKit.ts` en creati) y en store-kit `src/map-kit`. Las pantallas importan del wrapper, nunca del kit.

## Registrar una dirección (`MapKitPicker`)
Buscar con sugerencias · tocar el mapa o arrastrar el pin · pegar enlace de Google Maps o coordenadas ·
usar mi ubicación · ubicar desde ciudad/estado/país escritos. Todas devuelven el mismo `PlaceResult`.
Las respuestas tardías se descartan y `update:busy` avisa para bloquear "Guardar".

## Rendimiento
`maplibre-gl` y su CSS se cargan solo al crear un mapa. Montaje por `IntersectionObserver`.
Sin WebGL, el mapa avisa con `status: 'unsupported'` y no se crea.

## Usarlo en una app del monorepo
1. Agregar `"@app/map-kit": "workspace:*"` y `maplibre-gl` a la app.
2. Importar `@app/map-kit/styles.css` (el adaptador Vue ya lo importa) y definir las variables `--mk-*`/`--map-*`.
3. Crear el wrapper de configuración de la app y usar `MapKitView`/`MapKitPicker` solo a través de él.

## Pruebas
`pnpm test:map-kit` (Node ≥ 22) corre `tests/core.test.mjs` (clusters, viewport/URL, parser de ubicaciones, estilos)
y `tests/boundaries.test.mjs` (las reglas de arriba, revisando todo `apps/` y `packages/`).
El build del panel confirma que maplibre queda en su propio paquete (se baja solo al abrir una pantalla con mapa).
