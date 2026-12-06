#!/usr/bin/env sh
# Levanta el proyecto. Uso:
#   ./scripts/dev.sh          -> todo (db, redis, mailpit, api)
#   ./scripts/dev.sh api      -> solo la API (y sus dependencias)
#   ./scripts/dev.sh sites    -> apps/sites fuera de Docker (http://localhost:4321)
#   ./scripts/dev.sh db       -> solo db + redis + mailpit
#   ./scripts/dev.sh stop     -> detiene todo
set -e
cd "$(dirname "$0")/.."

case "${1:-all}" in
  all)  docker compose up ;;
  api)  docker compose up api ;;
  sites) pnpm dev:sites ;;
  db)   docker compose up db redis mailpit ;;
  stop) docker compose down ;;
  *)    echo "Opciones: all | api | sites | db | stop"; exit 1 ;;
esac
