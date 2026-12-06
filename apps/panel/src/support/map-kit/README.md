# support/map-kit

Unico sitio donde el panel configura `@app/map-kit` (como `support/maplibre` en proyectoAlquiler):
estilos de OpenFreeMap (sin clave), vista inicial (`VITE_MAP_CENTER`), textos traducidos (`map.*` en i18n) y el geocoder
(Nominatim). El resto del panel importa de `@/support/map-kit` (`useMapKit`, `MapKitPicker`, `MapKitView`) y nunca de
`@app/map-kit`: un test de `packages/map-kit` lo revisa.

- `MapKitPicker` registra un punto (buscar, tocar, arrastrar, pegar enlace/coordenadas, mi ubicacion). Emite `update:busy`:
  quien lo usa debe bloquear "Guardar" mientras `busy` sea true.
- `MapKitView` muestra puntos (sedes); maplibre se carga solo cuando el mapa entra en pantalla.
