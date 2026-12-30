import test from "node:test";
import assert from "node:assert/strict";
import {
  inferCategoryModule,
  isCategoryRelated,
} from "../src/lib/category-modules";
import { categorySchema } from "../src/lib/validation";
test("las categorías iniciales se asocian a sus pestañas sin depender de mayúsculas o acentos", () => {
  assert.equal(inferCategoryModule("Sesiones fotográficas"), "photos");
  assert.equal(inferCategoryModule("  SESIÓN FOTOGRÁFICA  "), "photos");
  assert.equal(inferCategoryModule("Streaming"), "streams");
  assert.equal(inferCategoryModule("Vida personal"), null);
});
test("la asociación conserva tareas/actividades y excluye registros privados de otros módulos como el diario", () => {
  assert.equal(
    isCategoryRelated(
      { module: "events", category: { linkedModule: "photos" } },
      "photos",
    ),
    true,
  );
  assert.equal(
    isCategoryRelated(
      { module: "tasks", category: { linkedModule: "photos" } },
      "photos",
    ),
    true,
  );
  assert.equal(
    isCategoryRelated(
      { module: "diary", category: { linkedModule: "photos" } },
      "photos",
    ),
    false,
  );
  assert.equal(
    isCategoryRelated(
      { module: "events", category: { linkedModule: null } },
      "photos",
    ),
    false,
  );
});
test("las pestañas vinculadas se validan y se pueden desactivar explícitamente", () => {
  const category = { name: "Mis sesiones", color: "#A8E6CF", shared: true };
  assert.equal(
    categorySchema.safeParse({ ...category, linkedModule: "photos" }).success,
    true,
  );
  assert.equal(
    categorySchema.safeParse({ ...category, linkedModule: "diary" }).success,
    false,
  );
  assert.equal(
    categorySchema.parse({ ...category, linkedModule: null }).linkedModule,
    null,
  );
});
