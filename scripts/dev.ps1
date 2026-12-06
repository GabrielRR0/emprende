# Levanta el proyecto. Uso:
#   .\scripts\dev.ps1            -> todo (db, redis, mailpit, api)
#   .\scripts\dev.ps1 api        -> solo la API (y sus dependencias: db, install)
#   .\scripts\dev.ps1 sites      -> apps/sites fuera de Docker (http://localhost:4321)
#   .\scripts\dev.ps1 db         -> solo db + redis + mailpit
#   .\scripts\dev.ps1 stop       -> detiene todo
param([string]$Target = "all")

Set-Location (Join-Path $PSScriptRoot "..")

switch ($Target) {
  "all"  { docker compose up }
  "api"  { docker compose up api }
  "sites" { pnpm dev:sites }
  "db"   { docker compose up db redis mailpit }
  "stop" { docker compose down }
  default { Write-Host "Opciones: all | api | sites | db | stop"; exit 1 }
}
