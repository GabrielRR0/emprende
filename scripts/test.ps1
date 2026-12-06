# Corre los tests. Uso:
#   .\scripts\test.ps1               -> todos
#   .\scripts\test.ps1 api           -> solo la API
#   .\scripts\test.ps1 sites         -> apps/sites (rutas, host, render de plantillas)
#   .\scripts\test.ps1 panel         -> panel del emprendedor (logica de las pantallas)
#   .\scripts\test.ps1 store-kit     -> carrito e islas de la tienda
#   .\scripts\test.ps1 templates     -> reglas de template:check y _compartido/ui
#   .\scripts\test.ps1 module auth   -> solo un modulo de la API
#   .\scripts\test.ps1 e2e           -> end-to-end de la API
param([string]$Target = "all", [string]$Name = "")

Set-Location (Join-Path $PSScriptRoot "..")

switch ($Target) {
  "all"    { pnpm test }
  "api"    { pnpm test:api }
  "sites"  { pnpm test:sites }
  "templates" { pnpm test:templates }
  "store-kit" { pnpm test:store-kit }
  "panel" { pnpm test:panel }
  "e2e"    { pnpm test:e2e }
  "module" {
    if (-not $Name) { Write-Host "Uso: .\scripts\test.ps1 module <nombre>"; exit 1 }
    pnpm test:module $Name
  }
  default { Write-Host "Opciones: all | api | sites | templates | store-kit | panel | e2e | module <nombre>"; exit 1 }
}
