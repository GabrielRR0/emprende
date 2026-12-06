declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>;
  export default component;
}

/** map-kit importa el CSS de maplibre; para vue-tsc basta saber que es un modulo. */
declare module "*.css";
