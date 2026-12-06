#!/usr/bin/env node
/**
 * Fronteras de @app/map-kit (complementan la regla de ESLint del monorepo):
 *  1. Fuera del kit nadie importa `@app/map-kit/core/*`: solo `@app/map-kit` o `@app/map-kit/vue`.
 *  2. El kit no importa nada del anfitrion (`@/`, `~`, `#`, `@app/*`, rutas relativas que salgan de packages/map-kit).
 *  3. `maplibre-gl` solo se nombra en core/engine/maplibre.ts (cambiar de libreria = tocar un archivo).
 *  4. Cada anfitrion configura el kit en UN solo wrapper: el panel solo importa `@app/map-kit` desde src/support/map-kit
 *     y store-kit desde src/map-kit (las pantallas usan el wrapper, no el kit).
 *  5. El indice publico (index.ts) nunca importa `maplibre-gl` (se carga bajo demanda).
 *
 * Uso: pnpm --filter @app/map-kit test
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = resolve(KIT, "../..");
const SKIP = new Set(["node_modules", "dist", ".git", ".astro", ".vercel", "coverage", "tests"]);
const EXT = /\.(vue|ts|tsx|js|mjs|mts|astro)$/;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else if (EXT.test(name)) yield full;
  }
}

/** Apps que envuelven el kit: su carpeta es la unica que lo importa. */
const WRAPPERS = [
  { app: "apps/panel/", dir: "apps/panel/src/support/map-kit/" },
  { app: "packages/store-kit/", dir: "packages/store-kit/src/map-kit/" },
];
const IMPORT_RE = /(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;
const importsOf = (src) => [...src.matchAll(IMPORT_RE)].map((m) => m[1] ?? m[2] ?? m[3]);
const rel = (f) => relative(ROOT, f).split(sep).join("/");
const inKit = (f) => f === KIT || f.startsWith(KIT + sep);

const problems = [];
for (const base of ["apps", "packages"]) {
  for (const file of walk(join(ROOT, base))) {
    const specs = importsOf(readFileSync(file, "utf8"));
    if (!inKit(file)) {
      for (const s of specs) if (/map-kit\/core(\/|$)/.test(s)) problems.push(`${rel(file)}: importa "${s}" (usa @app/map-kit o @app/map-kit/vue)`);
      const wrapper = WRAPPERS.find((w) => rel(file).startsWith(w.app));
      if (wrapper && !rel(file).startsWith(wrapper.dir)) {
        for (const s of specs) if (/^@app\/map-kit(\/|$)/.test(s)) problems.push(`${rel(file)}: importa "${s}" fuera de ${wrapper.dir} (usa el wrapper)`);
      }
      continue;
    }
    const isEngine = rel(file) === "packages/map-kit/core/engine/maplibre.ts";
    for (const s of specs) {
      if (/^(~|#|@\/|@app\/)/.test(s)) problems.push(`${rel(file)}: el kit importa del anfitrion ("${s}")`);
      if (s.startsWith(".") && !inKit(resolve(dirname(file), s))) problems.push(`${rel(file)}: import relativo fuera del kit ("${s}")`);
      if (/^maplibre-gl(\/|$)/.test(s) && !isEngine) problems.push(`${rel(file)}: solo core/engine/maplibre.ts puede importar "${s}"`);
    }
    if (rel(file) === "packages/map-kit/index.ts" && specs.some((s) => /^maplibre-gl/.test(s))) {
      problems.push("packages/map-kit/index.ts: no debe importar maplibre-gl (romperia la carga bajo demanda)");
    }
  }
}

if (problems.length) {
  console.error("Fronteras de map-kit rotas:\n - " + problems.join("\n - "));
  process.exit(1);
}
console.log("  ok  fronteras de map-kit (sin imports prohibidos)");
