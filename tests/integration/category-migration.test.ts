import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";

test("la migración asocia categorías existentes sin modificar sus registros", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.pathname, "/myu_test");
  const db = new PrismaClient();
  const rollback = new Error("rollback fixture");
  try {
    await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        "CREATE SCHEMA myu_category_migration_fixture",
      );
      await tx.$executeRawUnsafe(
        "SET LOCAL search_path TO myu_category_migration_fixture",
      );
      await tx.$executeRawUnsafe(
        'CREATE TABLE "Category" ("id" TEXT PRIMARY KEY, "name" TEXT NOT NULL)',
      );
      await tx.$executeRawUnsafe(
        `INSERT INTO "Category" VALUES ('a','Sesiones fotográficas'),('b','Streaming'),('c','Vida personal')`,
      );
      const sql = await readFile(
        "prisma/migrations/202612300002_category_modules/migration.sql",
        "utf8",
      );
      for (const statement of sql.split(";").filter((s) => s.trim()))
        await tx.$executeRawUnsafe(statement);
      const rows = await tx.$queryRawUnsafe<
        { id: string; linkedModule: string | null }[]
      >('SELECT "id", "linkedModule" FROM "Category" ORDER BY "id"');
      assert.deepEqual(rows, [
        { id: "a", linkedModule: "photos" },
        { id: "b", linkedModule: "streams" },
        { id: "c", linkedModule: null },
      ]);
      throw rollback;
    });
  } catch (e) {
    if (e !== rollback) throw e;
  } finally {
    await db.$disconnect();
  }
});
