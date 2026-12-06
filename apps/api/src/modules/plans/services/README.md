# services
```
services/
  plans.service.ts                     fachada
  catalog/plan-catalog.service.ts      planes que se ofrecen y todos (admin)
  management/plan-write.service.ts     editar un plan (reglas del plan por defecto + auditoría estricta)
  limits/plan-limits.service.ts        ÚNICA puerta de los límites (bloqueo + conteo en la misma transacción)
```
