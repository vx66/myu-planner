import test from "node:test";
import assert from "node:assert/strict";
import { canRead, moneyByCurrency, localDay } from "../src/lib/policy";
import { recordSchema, categorySchema } from "../src/lib/validation";
import { toCSV, toICS } from "../src/lib/export";
import { fromZonedInput, toZonedInput } from "../src/lib/dates";
test("privacidad: el diario es privado incluso si el indicador shared está mal", () => {
  assert.equal(
    canRead("b", { ownerId: "a", shared: true, module: "diary" }),
    false,
  );
  assert.equal(
    canRead("b", { ownerId: "a", shared: true, module: "tasks" }),
    true,
  );
  assert.equal(
    canRead("b", { ownerId: "a", shared: false, module: "notes" }),
    false,
  );
});
test("validación de módulos, fechas y enlaces privados", () => {
  const v = { module: "tasks", title: "Preparar peluca", status: "Pendiente" };
  assert.equal(recordSchema.safeParse(v).success, true);
  for (const bad of [
    { ...v, module: "unknown" },
    { ...v, status: "inexistente" },
    { ...v, data: { url: "javascript:alert(1)" } },
    { ...v, date: "2026-12-31T12:00:00Z", endDate: "2026-12-30T12:00:00Z" },
    { ...v, module: "diary", status: "Guardado", shared: true },
  ])
    assert.equal(recordSchema.safeParse(bad).success, false);
});
test("categorías admiten HEX y preservan datos archivados", () => {
  assert.equal(
    categorySchema.parse({
      name: "Cosplay",
      color: "#E5DDF7",
      shared: true,
      archived: true,
    }).archived,
    true,
  );
  assert.equal(
    categorySchema.safeParse({ name: "", color: "red", shared: true }).success,
    false,
  );
});
test("las monedas nunca se suman entre sí", () => {
  const sums = moneyByCurrency([
    { amount: "2000", currency: "CLP", type: "Ingreso" },
    { amount: "500", currency: "CLP", type: "Gasto" },
    { amount: "10", currency: "USD", type: "Ingreso" },
  ]);
  assert.equal(sums.CLP.balance, 1500);
  assert.equal(sums.USD.balance, 10);
});
test("exportación CSV neutraliza fórmulas e ICS escapa saltos", () => {
  const csv = toCSV(["Título"], [["=cmd"], ['Texto "bonito"']]);
  assert.match(csv, /'=cmd/);
  assert.match(csv, /""bonito""/);
  const ics = toICS([
    {
      id: "a",
      title: "Hola\nBEGIN:VEVENT",
      date: new Date("2026-12-30T12:00Z"),
      endDate: null,
      updatedAt: new Date("2026-12-30T12:00Z"),
    },
  ]);
  assert.equal(ics.split("BEGIN:VEVENT").length, 3);
  assert.match(ics, /SUMMARY:Hola\\nBEGIN:VEVENT/);
  assert.match(ics, /DTSTART:20261230T120000Z/);
});
test("horarios de Santiago se convierten sin depender del huso del servidor", () => {
  const iso = fromZonedInput("2026-12-30T15:30", "America/Santiago");
  assert.equal(iso, "2026-12-30T18:30:00.000Z");
  assert.equal(toZonedInput(iso, "America/Santiago"), "2026-12-30T15:30");
  assert.equal(
    localDay(new Date("2026-12-31T01:00:00Z"), "America/Santiago"),
    "2026-12-30",
  );
});
