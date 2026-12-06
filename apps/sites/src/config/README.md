# config

`env.ts` es el único lugar que lee `process.env` en `apps/sites`. Valida al primer uso; en producción no hay valores por
defecto, exige `https` y prohíbe la vista previa.
