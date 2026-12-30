import { Prisma } from "@prisma/client";
import { db } from "./db";
import { AppError } from "./auth";
import { recordSchema, type RecordInput } from "./validation";
import { visibleTo, categoryVisibleTo, localDay } from "./policy";
import { modules } from "./modules";
import { isLinkedCategoryModule } from "./category-modules";
type Tx = Prisma.TransactionClient;
const includeFor = (userId: string) =>
  ({
    category: true,
    checklist: { orderBy: { position: "asc" as const } },
    owner: { select: { id: true, name: true } },
    outgoing: { where: { target: { ...visibleTo(userId), deletedAt: null } } },
    incoming: { where: { source: { ...visibleTo(userId), deletedAt: null } } },
  }) satisfies Prisma.RecordInclude;
export async function listRecords(
  userId: string,
  module?: string,
  trash = false,
  query = "",
) {
  return db.record.findMany({
    where: {
      deletedAt: trash ? { not: null } : null,
      AND: [
        visibleTo(userId),
        ...(module
          ? [
              isLinkedCategoryModule(module)
                ? {
                    OR: [
                      { module },
                      {
                        module: { in: ["tasks", "events"] },
                        category: { linkedModule: module },
                      },
                    ],
                  }
                : { module },
            ]
          : []),
        ...(query
          ? [
              {
                OR: [
                  { title: { contains: query, mode: "insensitive" as const } },
                  {
                    description: {
                      contains: query,
                      mode: "insensitive" as const,
                    },
                  },
                ],
              },
            ]
          : []),
      ],
    },
    include: includeFor(userId),
    orderBy: [{ position: "asc" }, { date: "asc" }, { createdAt: "desc" }],
    take: 1000,
  });
}
async function authorized(tx: Tx, userId: string, id: string) {
  const row = await tx.record.findFirst({
    where: { id, ...visibleTo(userId) },
  });
  if (!row) throw new AppError("Registro no encontrado", 404);
  return row;
}
async function references(
  tx: Tx,
  userId: string,
  input: RecordInput,
  previousCategoryId?: string | null,
) {
  const refs: Record<string, string> = {
    contactId: "contacts",
    projectId: "projects",
    goalId: "goals",
    rewardId: "rewards",
    setId: "sets",
  };
  if (input.categoryId) {
    const category = await tx.category.findFirst({
      where: { id: input.categoryId, ...categoryVisibleTo(userId) },
    });
    if (!category || (category.archived && category.id !== previousCategoryId))
      throw new AppError("Categoría no disponible");
    if (input.shared && !category.shared)
      throw new AppError(
        "Usa una categoría compartida para un registro compartido",
      );
  }
  for (const [key, module] of Object.entries(refs)) {
    const id = String(input.data[key] || "");
    if (!id) continue;
    const target = await tx.record.findFirst({
      where: { id, module, deletedAt: null, ...visibleTo(userId) },
    });
    if (!target) throw new AppError("La referencia no está disponible");
    if (input.shared && !target.shared)
      throw new AppError(
        "Un registro compartido no puede enlazar información privada",
      );
  }
}
async function derived(
  tx: Tx,
  source: {
    id: string;
    ownerId: string;
    shared: boolean;
    title: string;
    date: Date | null;
    data: Prisma.JsonValue;
  },
  module: string,
  title: string,
  kind: string,
  extra: Record<string, string> = {},
) {
  const exists = await tx.recordLink.findFirst({
    where: { sourceId: source.id, kind },
    include: { target: true },
  });
  const allowed = new Set(modules[module].fields.map((field) => field.key));
  const data = Object.fromEntries(
    Object.entries(extra).filter(([key]) => allowed.has(key)),
  );
  const payload = source.data as Record<string, string>;
  for (const field of ["contactId", "platform", "projectId"])
    if (payload[field] && allowed.has(field)) data[field] = payload[field];
  if (exists) {
    await tx.record.update({
      where: { id: exists.targetId },
      data: {
        data: { ...(exists.target.data as object), ...data },
        version: { increment: 1 },
      },
    });
    return;
  }
  const record = await tx.record.create({
    data: {
      ownerId: source.ownerId,
      shared: source.shared,
      module,
      title,
      status: modules[module].states[0],
      date: source.date,
      data,
    },
  });
  await tx.recordLink.create({
    data: { sourceId: source.id, targetId: record.id, kind },
  });
  for (const key of ["contactId", "projectId", "goalId", "rewardId", "setId"]) {
    if (data[key])
      await tx.recordLink.upsert({
        where: {
          sourceId_targetId_kind: {
            sourceId: record.id,
            targetId: data[key],
            kind: "reference",
          },
        },
        create: { sourceId: record.id, targetId: data[key], kind: "reference" },
        update: {},
      });
  }
}
async function automate(tx: Tx, row: Awaited<ReturnType<typeof authorized>>) {
  const d = row.data as Record<string, string>;
  const m = row.module;
  const monetary = ["donations", "sales", "finances"].includes(m);
  const confirmed = row.status === "Confirmada" && !row.deletedAt;
  if (monetary) {
    if (confirmed) {
      if (!Number(d.amount) || !d.currency)
        throw new AppError("Indica monto y moneda antes de confirmar");
      await tx.financialTransaction.upsert({
        where: { sourceId: row.id },
        create: {
          sourceId: row.id,
          amount: new Prisma.Decimal(d.amount),
          currency: d.currency,
          type: m === "finances" && d.type === "Gasto" ? "Gasto" : "Ingreso",
          date: row.date ?? row.createdAt,
        },
        update: {
          amount: new Prisma.Decimal(d.amount),
          currency: d.currency,
          type: m === "finances" && d.type === "Gasto" ? "Gasto" : "Ingreso",
          date: row.date ?? row.createdAt,
        },
      });
    } else
      await tx.financialTransaction.deleteMany({ where: { sourceId: row.id } });
  }
  if (row.deletedAt) return;
  if (
    (m === "donations" && confirmed) ||
    (m === "gifts" && row.status === "Recibido")
  ) {
    await derived(tx, row, "thanks", `Agradecer: ${row.title}`, "thanks");
    if (d.reward) await derived(tx, row, "rewards", d.reward, "reward");
  }
  if (m === "sales" && confirmed) {
    const set = d.setId
      ? await tx.record.findUnique({ where: { id: d.setId } })
      : null;
    await derived(tx, row, "deliveries", `Entregar: ${row.title}`, "delivery", {
      url: String((set?.data as Record<string, string> | null)?.url || ""),
    });
  }
  if (m === "streams") {
    await derived(
      tx,
      row,
      "tasks",
      `Anunciar stream: ${row.title}`,
      "announce",
    );
    await derived(tx, row, "tasks", `Preparar clips: ${row.title}`, "clips");
  }
  if (m === "photos") {
    await derived(tx, row, "tasks", `Preparar sesión: ${row.title}`, "prepare");
    await derived(tx, row, "tasks", `Editar fotografías: ${row.title}`, "edit");
  }
}
export async function saveRecord(userId: string, raw: unknown) {
  const input = recordSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const existing = input.id ? await authorized(tx, userId, input.id) : null;
    if (existing && existing.module !== input.module)
      throw new AppError("El módulo no se puede cambiar");
    if (existing && existing.deletedAt)
      throw new AppError("Restaura el registro antes de editarlo");
    if (
      existing &&
      existing.ownerId !== userId &&
      existing.shared !== input.shared
    )
      throw new AppError(
        "Solo el propietario puede cambiar la privacidad",
        403,
      );
    await references(tx, userId, input, existing?.categoryId);
    // A referenced private resource must not be exposed through a shared aggregate.
    if (existing && input.shared) {
      const privateSource = await tx.recordLink.findFirst({
        where: { targetId: existing.id, source: { shared: false } },
      });
      if (privateSource)
        throw new AppError("Este registro pertenece a un flujo privado");
    }
    if (existing?.shared && !input.shared) {
      const children = await tx.recordLink.findMany({
        where: { sourceId: existing.id, kind: { not: "reference" } },
      });
      const affected = [existing.id, ...children.map((c) => c.targetId)];
      const external = await tx.recordLink.findFirst({
        where: {
          targetId: { in: affected },
          sourceId: { notIn: affected },
          source: { shared: true },
        },
      });
      if (external)
        throw new AppError(
          "Este registro está referenciado por otro registro compartido. Cambia primero la privacidad del registro que lo referencia.",
        );
      await tx.record.updateMany({
        where: { id: { in: children.map((c) => c.targetId) }, ownerId: userId },
        data: { shared: false, version: { increment: 1 } },
      });
    }
    const data = {
      title: input.title,
      description: input.description,
      shared: input.module === "diary" ? false : input.shared,
      status: input.status,
      priority: input.priority,
      date: input.date ? new Date(input.date) : null,
      endDate: input.endDate ? new Date(input.endDate) : null,
      categoryId: input.categoryId || null,
      favorite: input.favorite,
      data: input.data as Prisma.InputJsonValue,
    };
    let row;
    if (existing) {
      const changed = await tx.record.updateMany({
        where: { id: existing.id, version: input.version ?? -1 },
        data: { ...data, version: { increment: 1 } },
      });
      if (!changed.count)
        throw new AppError(
          "Alguien editó este registro. Recarga antes de guardar.",
          409,
        );
      row = await tx.record.findUniqueOrThrow({ where: { id: existing.id } });
    } else
      row = await tx.record.create({
        data: { ...data, module: input.module, ownerId: userId },
      });
    await tx.checklistItem.deleteMany({ where: { recordId: row.id } });
    const defaults =
      input.module === "streams"
        ? [
            "OBS y escenas",
            "Micrófono y audio",
            "Cámara e iluminación",
            "Anuncio en redes",
          ]
        : input.module === "projects"
          ? ["Peluca", "Traje", "Accesorios", "Calzado", "Maquillaje", "Props"]
          : input.module === "conventions"
            ? ["Entrada", "Transporte", "Cosplay", "Equipaje"]
            : [];
    const checklist =
      !existing && !input.checklist.length
        ? defaults.map((title) => ({ title, done: false }))
        : input.checklist;
    if (checklist.length)
      await tx.checklistItem.createMany({
        data: checklist.map((c, position) => ({
          ...c,
          position,
          recordId: row.id,
        })),
      });
    await tx.recordLink.deleteMany({
      where: { sourceId: row.id, kind: "reference" },
    });
    for (const key of ["contactId", "projectId", "goalId", "rewardId", "setId"])
      if (input.data[key])
        await tx.recordLink.upsert({
          where: {
            sourceId_targetId_kind: {
              sourceId: row.id,
              targetId: String(input.data[key]),
              kind: "reference",
            },
          },
          create: {
            sourceId: row.id,
            targetId: String(input.data[key]),
            kind: "reference",
          },
          update: {},
        });
    await automate(tx, row);
    await tx.activityLog.create({
      data: {
        userId,
        recordId: row.id,
        action: existing ? "Registro actualizado" : "Registro creado",
      },
    });
    return tx.record.findUniqueOrThrow({
      where: { id: row.id },
      include: includeFor(userId),
    });
  });
}
export async function recordAction(
  userId: string,
  id: string,
  action: string,
  timezone: string,
) {
  if (action === "duplicate") {
    const row = await db.record.findFirst({
      where: { id, ...visibleTo(userId) },
      include: { checklist: true },
    });
    if (!row) throw new AppError("Registro no encontrado", 404);
    return saveRecord(userId, {
      ...row,
      id: undefined,
      version: undefined,
      title: `${row.title} (copia)`,
      date: row.date?.toISOString(),
      endDate: row.endDate?.toISOString(),
    });
  }
  return db.$transaction(async (tx) => {
    const row = await authorized(tx, userId, id);
    if (row.deletedAt && action !== "restore")
      throw new AppError("Restaura el registro antes de modificarlo");
    if (action.startsWith("convert-") && row.module === "ideas") {
      const targetModule = action.slice(8);
      if (!["tasks", "projects", "posts", "streams"].includes(targetModule))
        throw new AppError("Conversión no disponible");
      await tx.record.update({
        where: { id },
        data: { version: { increment: 1 } },
      });
      const existing = await tx.recordLink.findFirst({
        where: { sourceId: id, kind: action },
        include: { target: true },
      });
      if (existing) return existing.target;
      const fields = new Set(modules[targetModule].fields.map((f) => f.key));
      const data = Object.fromEntries(
        Object.entries(row.data as object).filter(([key]) => fields.has(key)),
      );
      const target = await tx.record.create({
        data: {
          module: targetModule,
          title: row.title,
          description: row.description,
          ownerId: userId,
          shared: row.shared,
          status: modules[targetModule].states[0],
          priority: row.priority,
          date: row.date,
          categoryId: row.categoryId,
          data,
        },
      });
      await tx.recordLink.create({
        data: { sourceId: id, targetId: target.id, kind: action },
      });
      await tx.record.update({ where: { id }, data: { status: "Utilizada" } });
      await automate(tx, target);
      await tx.activityLog.create({
        data: {
          userId,
          recordId: id,
          action: `Idea convertida a ${modules[targetModule].singular}`,
        },
      });
      return target;
    }
    if (["trash", "restore"].includes(action) && row.ownerId !== userId)
      throw new AppError("Solo el propietario puede eliminar o restaurar", 403);
    const data: Prisma.RecordUpdateInput = { version: { increment: 1 } };
    if (action === "trash") data.deletedAt = new Date();
    else if (action === "restore") data.deletedAt = null;
    else if (action === "tomorrow") {
      data.date = new Date((row.date?.getTime() ?? Date.now()) + 86400e3);
    } else if (action === "habit" && row.module === "habits") {
      const payload = row.data as Record<string, Prisma.JsonValue>;
      const day = localDay(new Date(), timezone);
      const dates = Array.isArray(payload.completedDates)
        ? (payload.completedDates as string[])
        : [];
      data.data = {
        ...payload,
        completedDates: dates.includes(day)
          ? dates.filter((d) => d !== day)
          : [...dates, day],
      } as Prisma.InputJsonValue;
    } else throw new AppError("Acción no disponible");
    const updated = await tx.record.update({ where: { id }, data });
    await automate(tx, updated);
    await tx.activityLog.create({ data: { userId, recordId: id, action } });
    return updated;
  });
}
export async function financialSummary(userId: string) {
  return db.financialTransaction.findMany({
    where: { source: { ...visibleTo(userId), deletedAt: null } },
    include: { source: { select: { title: true, module: true, data: true } } },
    orderBy: { date: "desc" },
    take: 5000,
  });
}
