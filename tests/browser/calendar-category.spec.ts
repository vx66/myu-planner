import { test, expect } from "@playwright/test";
test("actividades por categoría y sesiones completas se encuentran desde su pestaña", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Nombre de usuario").fill("testmyu");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill(process.env.TEST_PASSWORD!);
  await page.getByRole("button", { name: "Entrar a mi espacio" }).click();
  await expect(page.getByRole("heading", { name: /Test Myu/ })).toBeVisible();
  await page.goto("/calendar");
  await page
    .getByRole("button", { name: "Nueva actividad", exact: true })
    .click();
  await page
    .getByLabel("Título", { exact: true })
    .fill("Actividad fotográfica del calendario");
  await page
    .getByRole("combobox", { name: "Categoría", exact: true })
    .selectOption({ label: "Sesiones fotográficas" });
  await expect(
    page.getByText(
      "También aparecerá en Sesiones fotográficas, como tarea o actividad relacionada.",
    ),
  ).toBeVisible();
  await page.getByLabel("Inicio / fecha límite").fill("2027-01-10T15:00");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.goto("/photos");
  await expect(
    page.getByRole("heading", {
      name: "Actividad fotográfica del calendario",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("heading", {
      name: "Actividad fotográfica del calendario",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Editar actividad" }),
  ).toBeVisible();
  await page
    .getByLabel("Descripción y notas")
    .fill("Editada desde la pestaña de sesiones");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.reload();
  await expect(
    page.getByText("Editada desde la pestaña de sesiones", { exact: true }),
  ).toBeVisible();
  await page.goto("/calendar");
  await page
    .getByRole("button", { name: "Nueva actividad", exact: true })
    .click();
  await page
    .getByLabel("Título", { exact: true })
    .fill("Sesión completa del calendario");
  await page
    .getByRole("combobox", { name: /Tipo de actividad/ })
    .selectOption("photos");
  await expect(page.getByLabel("Título", { exact: true })).toHaveValue(
    "Sesión completa del calendario",
  );
  await page
    .getByRole("combobox", { name: "Estado", exact: true })
    .selectOption("Planificada");
  await page.getByLabel("Ubicación", { exact: true }).fill("Estudio local");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.goto("/photos");
  await expect(
    page.getByRole("heading", {
      name: "Sesión completa del calendario",
      exact: true,
    }),
  ).toBeVisible();
});
