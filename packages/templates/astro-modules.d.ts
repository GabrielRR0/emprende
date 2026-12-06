// Para `tsc` sobre los .ts del paquete (index.ts que reexportan componentes). Astro y su editor usan sus propios tipos.
declare module '*.astro' {
  const Component: (props: Record<string, unknown>) => unknown;
  export default Component;
}
