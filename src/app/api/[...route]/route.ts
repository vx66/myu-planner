import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import {
  requireUser,
  verifyOrigin,
  login,
  logout,
  changePassword,
  AppError,
} from "@/lib/auth";
import {
  listRecords,
  saveRecord,
  recordAction,
  financialSummary,
} from "@/lib/records";
import { categorySchema, profileSchema } from "@/lib/validation";
import { visibleTo, categoryVisibleTo } from "@/lib/policy";
import { toCSV, toICS } from "@/lib/export";
import { modules } from "@/lib/modules";
import { inferCategoryModule } from "@/lib/category-modules";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ route: string[] }> };
const response = (v: unknown, status = 200) =>
  NextResponse.json(v, { status, headers: { "Cache-Control": "no-store" } });
function failure(e: unknown) {
  if (e instanceof z.ZodError)
    return response(
      {
        error: e.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("\n"),
      },
      422,
    );
  if (e instanceof AppError) return response({ error: e.message }, e.status);
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
    return response({ error: "Ese valor ya existe. Revisa los datos." }, 409);
  return response(
    {
      error:
        "No se pudo completar la operación. Revisa la conexión e inténtalo nuevamente.",
    },
    500,
  );
}
export async function GET(request: Request, ctx: Context) {
  try {
    const path = (await ctx.params).route.join("/");
    if (path === "health") {
      await db.$queryRaw`SELECT 1`;
      return response({ status: "ok" });
    }
    const user = await requireUser();
    const url = new URL(request.url);
    if (path === "bootstrap") {
      const [records, categories, users, transactions, sessions, activity] =
        await Promise.all([
          listRecords(user.id),
          db.category.findMany({
            where: categoryVisibleTo(user.id),
            orderBy: { position: "asc" },
          }),
          db.user.findMany({ select: { id: true, name: true } }),
          financialSummary(user.id),
          db.session.findMany({
            where: { userId: user.id, expiresAt: { gt: new Date() } },
            select: { id: true, createdAt: true, expiresAt: true },
            orderBy: { createdAt: "desc" },
          }),
          db.activityLog.findMany({
            where: { userId: user.id },
            orderBy: { createdAt: "desc" },
            take: 50,
          }),
        ]);
      return response({
        user,
        records,
        categories,
        users,
        transactions,
        sessions,
        activity,
      });
    }
    if (path === "records")
      return response(
        await listRecords(
          user.id,
          url.searchParams.get("module") || undefined,
          url.searchParams.get("trash") === "1",
          url.searchParams.get("q")?.slice(0, 200) || "",
        ),
      );
    if (path === "export") {
      const rows = await listRecords(
        user.id,
        url.searchParams.get("module") || undefined,
      );
      const format = url.searchParams.get("format");
      return new Response(
        format === "ics"
          ? toICS(rows.filter((r) => modules[r.module]?.calendar))
          : toCSV(
              [
                "Título",
                "Módulo",
                "Estado",
                "Prioridad",
                "Fecha",
                "Descripción",
                "Visibilidad",
              ],
              rows.map((r) => [
                r.title,
                r.module,
                r.status,
                r.priority,
                r.date?.toISOString(),
                r.description,
                r.shared ? "Compartido" : "Privado",
              ]),
            ),
        {
          headers: {
            "Content-Type":
              format === "ics"
                ? "text/calendar; charset=utf-8"
                : "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="myu.${format === "ics" ? "ics" : "csv"}"`,
            "Cache-Control": "no-store",
          },
        },
      );
    }
    if (path === "export-finances") {
      const rows = await financialSummary(user.id);
      return new Response(
        toCSV(
          ["Título", "Tipo", "Monto", "Moneda", "Fecha"],
          rows.map((r) => [
            r.source.title,
            r.type,
            r.amount,
            r.currency,
            r.date.toISOString(),
          ]),
        ),
        {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="finanzas.csv"',
            "Cache-Control": "no-store",
          },
        },
      );
    }
    throw new AppError("Ruta no encontrada", 404);
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request, ctx: Context) {
  try {
    await verifyOrigin(request);
    if (Number(request.headers.get("content-length") || 0) > 200000)
      throw new AppError("Solicitud demasiado grande", 413);
    const text = await request.text();
    if (text.length > 200000)
      throw new AppError("Solicitud demasiado grande", 413);
    const body = JSON.parse(text);
    const route = (await ctx.params).route;
    if (route[0] === "login") {
      const v = z
        .object({
          username: z.string().min(1).max(40),
          password: z.string().min(1).max(72),
          remember: z.boolean(),
        })
        .parse(body);
      await login(v.username, v.password, v.remember);
      return response({ ok: true });
    }
    const user = await requireUser();
    if (route[0] === "logout") {
      await logout();
      return response({ ok: true });
    }
    if (route[0] === "password") {
      const v = z
        .object({ current: z.string().max(72), next: z.string().max(72) })
        .parse(body);
      await changePassword(user.id, v.current, v.next);
      return response({ ok: true });
    }
    if (route[0] === "records") {
      if (route[1] && route[2])
        return response(
          await recordAction(user.id, route[1], route[2], user.timezone),
        );
      return response(await saveRecord(user.id, body));
    }
    if (route[0] === "categories") {
      const v = categorySchema.parse(body);
      const { id, ...data } = v;
      if (id) {
        const old = await db.category.findFirst({
          where: { id, ownerId: user.id },
        });
        if (!old)
          throw new AppError(
            "Solo el propietario puede editar esta categoría",
            403,
          );
        if (
          old.shared &&
          !data.shared &&
          (await db.record.count({ where: { categoryId: id, shared: true } }))
        )
          throw new AppError("Esta categoría tiene registros compartidos");
        return response(await db.category.update({ where: { id }, data }));
      }
      return response(
        await db.category.create({
          data: {
            ...data,
            ownerId: user.id,
            linkedModule:
              data.linkedModule === undefined
                ? inferCategoryModule(data.name)
                : data.linkedModule,
          },
        }),
      );
    }
    if (route[0] === "profile") {
      const v = profileSchema.parse(body);
      return response(
        await db.user.update({
          where: { id: user.id },
          data: {
            ...v,
            email: v.email || null,
            avatar: v.avatar || null,
            settings: { ...(user.settings as object), ...v.settings },
          },
          select: { id: true, name: true },
        }),
      );
    }
    if (route[0] === "sessions" && route[1]) {
      await db.session.deleteMany({ where: { id: route[1], userId: user.id } });
      return response({ ok: true });
    }
    if (route[0] === "preferences") {
      const prefs = z
        .object({
          widgets: z.array(z.string()).max(12).optional(),
          theme: z.enum(["light", "dark", "system"]).optional(),
        })
        .parse(body);
      await db.user.update({
        where: { id: user.id },
        data: { settings: { ...(user.settings as object), ...prefs } },
      });
      return response({ ok: true });
    }
    if (route[0] === "notifications") {
      const v = z
        .object({ readIds: z.array(z.string().max(200)).max(1000) })
        .parse(body);
      const allowed = await db.record.findMany({
        where: {
          ...visibleTo(user.id),
          id: { in: v.readIds.map((id) => id.split(":")[0]) },
        },
        select: { id: true },
      });
      const ids = new Set(allowed.map((r) => r.id));
      const prev = user.settings as { readNotifications?: string[] };
      const readNotifications = Array.from(
        new Set([
          ...(prev.readNotifications || []),
          ...v.readIds.filter((id) => ids.has(id.split(":")[0])),
        ]),
      ).slice(-1000);
      await db.user.update({
        where: { id: user.id },
        data: { settings: { ...(user.settings as object), readNotifications } },
      });
      return response({ ok: true });
    }
    throw new AppError("Ruta no encontrada", 404);
  } catch (e) {
    return failure(e);
  }
}
