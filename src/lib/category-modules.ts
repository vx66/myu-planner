// A category can collect generic tasks/calendar activities in a specialist tab.
// The original record and its state stay unchanged; no copies or automations are created.
export const linkedCategoryModules = [
  "photos",
  "streams",
  "posts",
  "projects",
  "conventions",
  "rewards",
  "deliveries",
] as const;
export type LinkedCategoryModule = (typeof linkedCategoryModules)[number];
export function isLinkedCategoryModule(
  value: string,
): value is LinkedCategoryModule {
  return (linkedCategoryModules as readonly string[]).includes(value);
}
export function inferCategoryModule(name: string): LinkedCategoryModule | null {
  const key = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
  const defaults: Record<string, LinkedCategoryModule> = {
    "sesiones fotograficas": "photos",
    "sesion fotografica": "photos",
    fotografia: "photos",
    fotografias: "photos",
    "sesiones de fotos": "photos",
    "sesion de fotos": "photos",
    streaming: "streams",
    streams: "streams",
    "redes sociales": "posts",
    cosplay: "projects",
    convenciones: "conventions",
    recompensas: "rewards",
    entregas: "deliveries",
  };
  return defaults[key] ?? null;
}
export function isCategoryRelated(
  record: {
    module: string;
    category?: { linkedModule?: string | null } | null;
  },
  view: string,
) {
  return (
    isLinkedCategoryModule(view) &&
    ["tasks", "events"].includes(record.module) &&
    record.category?.linkedModule === view
  );
}
