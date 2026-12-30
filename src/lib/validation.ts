import { z } from "zod";
import { modules, isModule } from "./modules";
import { isLinkedCategoryModule } from "./category-modules";
export const safeUrl = z
  .string()
  .max(2000)
  .refine(
    (v) => !v || /^https:\/\/[^\s]+$/i.test(v),
    "Usa un enlace HTTPS válido",
  );
export const recordSchema = z
  .object({
    id: z.string().optional(),
    module: z.string().refine(isModule),
    title: z.string().trim().min(1, "Escribe un título").max(200),
    description: z.string().max(50000).default(""),
    shared: z.boolean().default(false),
    status: z.string().max(60),
    priority: z.enum(["Baja", "Normal", "Alta", "Urgente"]).default("Normal"),
    date: z.iso.datetime().nullable().optional(),
    endDate: z.iso.datetime().nullable().optional(),
    categoryId: z.string().nullable().optional(),
    favorite: z.boolean().default(false),
    version: z.number().int().min(0).optional(),
    data: z
      .record(
        z.string(),
        z.union([
          z.string().max(20000),
          z.number().finite(),
          z.array(z.string()),
        ]),
      )
      .default({}),
    checklist: z
      .array(
        z.object({
          title: z.string().trim().min(1).max(300),
          done: z.boolean(),
        }),
      )
      .max(100)
      .default([]),
  })
  .superRefine((v, ctx) => {
    const m = modules[v.module];
    if (!m) return;
    if (!m.states.includes(v.status))
      ctx.addIssue({
        code: "custom",
        message: "Estado no válido",
        path: ["status"],
      });
    if (m.private && v.shared)
      ctx.addIssue({
        code: "custom",
        message: "El diario siempre es privado",
        path: ["shared"],
      });
    if (v.date && v.endDate && v.endDate < v.date)
      ctx.addIssue({
        code: "custom",
        message: "El término debe ser posterior al inicio",
        path: ["endDate"],
      });
    for (const [key, value] of Object.entries(v.data)) {
      const field = m.fields.find((f) => f.key === key);
      if (
        !field &&
        !(
          key === "completedDates" &&
          v.module === "habits" &&
          Array.isArray(value) &&
          value.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
        )
      ) {
        ctx.addIssue({
          code: "custom",
          message: "Campo no permitido",
          path: ["data", key],
        });
        continue;
      }
      if (!value || !field) continue;
      if (field.type === "url" && !safeUrl.safeParse(value).success)
        ctx.addIssue({
          code: "custom",
          message: "Usa un enlace HTTPS válido",
          path: ["data", key],
        });
      if (
        field.type === "number" &&
        (!Number.isFinite(Number(value)) ||
          Number(value) < 0 ||
          Number(value) > 999999999999)
      )
        ctx.addIssue({
          code: "custom",
          message: "Monto o cantidad no válido",
          path: ["data", key],
        });
      if (field.options && !field.options.includes(String(value)))
        ctx.addIssue({
          code: "custom",
          message: "Opción no válida",
          path: ["data", key],
        });
      if (field.type === "email" && !z.email().safeParse(value).success)
        ctx.addIssue({
          code: "custom",
          message: "Correo no válido",
          path: ["data", key],
        });
    }
  });
export type RecordInput = z.infer<typeof recordSchema>;
export const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(80),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  icon: z.string().max(30).default("leaf"),
  shared: z.boolean(),
  archived: z.boolean().default(false),
  position: z.number().int().min(0).default(0),
  linkedModule: z
    .string()
    .refine(isLinkedCategoryModule, "Pestaña no válida")
    .nullable()
    .optional(),
});
export const profileSchema = z.object({
  name: z.string().trim().min(1).max(80),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,40}$/),
  email: z.union([z.email(), z.literal("")]),
  bio: z.string().max(500),
  avatar: safeUrl,
  timezone: z.string().refine((v) => {
    try {
      new Intl.DateTimeFormat("es", { timeZone: v });
      return true;
    } catch {
      return false;
    }
  }, "Zona horaria no válida"),
  settings: z.object({
    theme: z.enum(["light", "dark", "system"]),
    currency: z.enum(["CLP", "USD", "EUR", "JPY"]),
    accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    language: z.enum(["es-CL"]),
    notifications: z.boolean(),
    quietStart: z.string().regex(/^\d{2}:\d{2}$/),
    quietEnd: z.string().regex(/^\d{2}:\d{2}$/),
    widgets: z.array(z.string()).max(12),
  }),
});
