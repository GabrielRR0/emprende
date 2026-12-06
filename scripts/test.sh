#!/usr/bin/env sh
# Corre los tests. Uso:
#   ./scripts/test.sh               -> todos
#   ./scripts/test.sh api           -> solo la API
#   ./scripts/test.sh sites         -> apps/sites (rutas, host, render de plantillas)
#   ./scripts/test.sh panel         -> panel del emprendedor (logica de las pantallas)
#   ./scripts/test.sh store-kit     -> carrito e islas de la tienda
#   ./scripts/test.sh templates     -> reglas de template:check y _compartido/ui
#   ./scripts/test.sh module auth   -> solo un modulo de la API
#   ./scripts/test.sh e2e           -> end-to-end de la API
set -e
cd "$(dirname "$0")/.."

case "${1:-all}" in
  all)    pnpm test ;;
  api)    pnpm test:api ;;
  sites)  pnpm test:sites ;;
  templates) pnpm test:templates ;;
  store-kit) pnpm test:store-kit ;;
  panel) pnpm test:panel ;;
  e2e)    pnpm test:e2e ;;
  module) [ -n "$2" ] || { echo "Uso: ./scripts/test.sh module <nombre>"; exit 1; }
          pnpm test:module "$2" ;;
  *)      echo "Opciones: all | api | sites | templates | store-kit | panel | e2e | module <nombre>"; exit 1 ;;
esac
