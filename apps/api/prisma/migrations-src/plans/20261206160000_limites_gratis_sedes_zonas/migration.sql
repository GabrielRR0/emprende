-- Plan gratis: 5 sedes y 5 zonas de entrega, y paginas sin tope (no cuestan: lo que pesa son las imagenes y los sitios).
-- Solo se toca lo que sigue con el valor inicial, para no pisar lo que el admin ya haya editado.
UPDATE "Plan" SET "limits" = "limits" || '{"locations":5,"deliveryZones":5}'::jsonb, "updatedAt" = CURRENT_TIMESTAMP
  WHERE "code" = 'free' AND "limits"->'locations' = '1'::jsonb AND "limits"->'deliveryZones' = '1'::jsonb;
UPDATE "Plan" SET "limits" = "limits" || '{"pages":null}'::jsonb, "updatedAt" = CURRENT_TIMESTAMP
  WHERE "code" IN ('free', 'basico') AND "limits"->'pages' IN ('5'::jsonb, '10'::jsonb);
-- Basico no puede ofrecer menos que Gratis.
UPDATE "Plan" SET "limits" = "limits" || '{"locations":10,"deliveryZones":10}'::jsonb, "updatedAt" = CURRENT_TIMESTAMP
  WHERE "code" = 'basico' AND "limits"->'locations' = '3'::jsonb AND "limits"->'deliveryZones' = '5'::jsonb;
