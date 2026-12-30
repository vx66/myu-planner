ALTER TABLE "Category" ADD COLUMN "linkedModule" TEXT;

UPDATE "Category" SET "linkedModule" = CASE
  WHEN translate(lower(trim("name")), 'áéíóúü', 'aeiouu') IN ('sesiones fotograficas', 'sesion fotografica', 'fotografia', 'fotografias', 'sesiones de fotos', 'sesion de fotos') THEN 'photos'
  WHEN lower(trim("name")) IN ('streaming', 'streams') THEN 'streams'
  WHEN lower(trim("name")) = 'redes sociales' THEN 'posts'
  WHEN lower(trim("name")) = 'cosplay' THEN 'projects'
  WHEN lower(trim("name")) = 'convenciones' THEN 'conventions'
  WHEN lower(trim("name")) = 'recompensas' THEN 'rewards'
  WHEN lower(trim("name")) = 'entregas' THEN 'deliveries'
  ELSE NULL
END;

CREATE INDEX "Category_linkedModule_idx" ON "Category"("linkedModule");
